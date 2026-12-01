"""Read access to course content."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import not_found
from app.models import Course, PathNode, Sentence, Unit


def _full_course_query():
    return select(Course).options(
        selectinload(Course.sounds),
        selectinload(Course.units).selectinload(Unit.nodes),
        selectinload(Course.units).selectinload(Unit.vocab),
        selectinload(Course.units).selectinload(Unit.tips),
        selectinload(Course.units).selectinload(Unit.sentences).selectinload(Sentence.alternatives),
    )


def list_courses(db: Session) -> list[Course]:
    return list(db.scalars(_full_course_query().order_by(Course.position)))


def get_course(db: Session, course_id: str) -> Course:
    course = db.scalar(_full_course_query().where(Course.id == course_id))
    if not course:
        raise not_found(f"Course '{course_id}'")
    return course


def get_node(db: Session, node_id: str) -> PathNode:
    node = db.get(PathNode, node_id)
    if not node:
        raise not_found(f"Lesson '{node_id}'")
    return node


def flat_nodes(course: Course) -> list[PathNode]:
    return [n for u in course.units for n in u.nodes]


def vocab_dicts(units: list[Unit]) -> list[dict]:
    return [{"target": v.target, "english": v.english, "emoji": v.emoji} for u in units for v in u.vocab]


def sentence_dicts(units: list[Unit]) -> list[dict]:
    return [
        {
            "target": s.target,
            "english": s.english,
            "altEnglish": [a.text for a in s.alternatives if a.lang == "english"],
            "altTarget": [a.text for a in s.alternatives if a.lang == "target"],
        }
        for u in units
        for s in u.sentences
    ]
