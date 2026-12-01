"""Learning-path progression. The backend is the authority on node status.

Rules (unchanged from the original frontend):
* Nodes before the first unfinished lesson are `completed`.
* That first unfinished (non-chest) node is `active`; everything after is `locked`.
* Chests never block: once reached they are `active` (claimable) until claimed.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ChestClaim, Course, NodeProgress, PathNode, Unit


@dataclass
class CourseProgress:
    levels: dict[str, int]
    claimed: set[str]

    def done(self, node: PathNode) -> bool:
        if node.kind == "chest":
            return node.id in self.claimed
        return self.levels.get(node.id, 0) >= node.levels


def load_progress(db: Session, user_id: int, course: Course) -> CourseProgress:
    node_ids = [n.id for u in course.units for n in u.nodes]
    levels = {
        p.node_id: p.levels_completed
        for p in db.scalars(select(NodeProgress).where(NodeProgress.user_id == user_id, NodeProgress.node_id.in_(node_ids)))
    }
    claimed = set(db.scalars(select(ChestClaim.node_id).where(ChestClaim.user_id == user_id, ChestClaim.node_id.in_(node_ids))))
    return CourseProgress(levels, claimed)


def path_status(course: Course, p: CourseProgress) -> dict[str, str]:
    out: dict[str, str] = {}
    found_active = False
    for unit in course.units:
        for node in unit.nodes:
            if found_active:
                out[node.id] = "locked"
            elif node.kind == "chest":
                out[node.id] = "completed" if p.done(node) else "active"
            elif p.done(node):
                out[node.id] = "completed"
            else:
                out[node.id] = "active"
                found_active = True
    return out


def unit_complete(unit: Unit, p: CourseProgress) -> bool:
    return all(n.kind == "chest" or p.done(n) for n in unit.nodes)


def learned_units(course: Course, p: CourseProgress) -> list[Unit]:
    """Units whose first lesson has been started. Words count as learned there."""
    units = [u for u in course.units if p.levels.get(u.nodes[0].id, 0) > 0]
    return units or [course.units[0]]


def words_learned(course: Course, p: CourseProgress) -> int:
    return sum(len(u.vocab) for u in course.units if p.levels.get(u.nodes[0].id, 0) > 0)


def set_level(db: Session, user_id: int, node: PathNode, now_ms: int) -> int:
    row = db.get(NodeProgress, (user_id, node.id))
    if not row:
        row = NodeProgress(user_id=user_id, node_id=node.id, levels_completed=0, updated_at=now_ms)
        db.add(row)
    row.levels_completed = min(node.levels, row.levels_completed + 1)
    row.updated_at = now_ms
    return row.levels_completed
