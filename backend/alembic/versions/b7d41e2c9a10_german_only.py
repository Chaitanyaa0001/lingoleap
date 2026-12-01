"""German-only: retire the Spanish and French courses.

LingoLeap is now an English → German course. This data migration removes the
retired courses without leaving orphaned rows:

1. Every learner who was enrolled in (or active on) a retired course is
   enrolled in German and German becomes their active course.
2. Learner rows that reference retired content are deleted, children first:
   lesson attempts, mistakes, node progress, chest claims, enrollments.
3. The retired course content is deleted, children first.

Account-wide data is kept: total XP, gems, hearts, streak, daily activity,
quests, purchases, achievements and follows.

On a fresh database this is a no-op (the seed only creates German).
Deleted learning history can't be recreated, so downgrade does nothing.

Revision ID: b7d41e2c9a10
Revises: a0850c454c39
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "b7d41e2c9a10"
down_revision: str | None = "a0850c454c39"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

KEEP = "de"
RETIRED = ("es", "fr")


def upgrade() -> None:
    bind = op.get_bind()
    params = {"keep": KEEP, "r0": RETIRED[0], "r1": RETIRED[1]}
    retired = "(:r0, :r1)"
    units = f"(SELECT id FROM units WHERE course_id IN {retired})"
    nodes = f"(SELECT id FROM path_nodes WHERE unit_id IN {units})"
    sentences = f"(SELECT id FROM sentences WHERE unit_id IN {units})"

    def run(sql: str) -> None:
        bind.execute(sa.text(sql), params)

    german_exists = bind.execute(sa.text("SELECT 1 FROM courses WHERE id = :keep"), params).first() is not None
    if german_exists:
        # 1. Move affected learners to German.
        affected = (
            f"SELECT id FROM users WHERE active_course_id IN {retired} "
            f"UNION SELECT user_id FROM enrollments WHERE course_id IN {retired}"
        )
        now_ms = "CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)"
        run(
            f"INSERT INTO enrollments (user_id, course_id, enrolled_at) "
            f"SELECT a.id, :keep, {now_ms} FROM ({affected}) a "
            f"WHERE NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.user_id = a.id AND e.course_id = :keep)"
        )
        run(f"UPDATE users SET active_course_id = :keep WHERE active_course_id IN {retired}")
    else:
        run(f"UPDATE users SET active_course_id = NULL WHERE active_course_id IN {retired}")

    # 2. Learner rows that point at retired content.
    run(f"DELETE FROM lesson_attempts WHERE course_id IN {retired} OR node_id IN {nodes}")
    run(f"DELETE FROM mistakes WHERE course_id IN {retired}")
    run(f"DELETE FROM node_progress WHERE node_id IN {nodes}")
    run(f"DELETE FROM chest_claims WHERE node_id IN {nodes}")
    run(f"DELETE FROM enrollments WHERE course_id IN {retired}")

    # 3. Retired content, children first.
    run(f"DELETE FROM sentence_alternatives WHERE sentence_id IN {sentences}")
    run(f"DELETE FROM sentences WHERE unit_id IN {units}")
    run(f"DELETE FROM vocab WHERE unit_id IN {units}")
    run(f"DELETE FROM guide_tips WHERE unit_id IN {units}")
    run(f"DELETE FROM path_nodes WHERE unit_id IN {units}")
    run(f"DELETE FROM units WHERE course_id IN {retired}")
    run(f"DELETE FROM course_sounds WHERE course_id IN {retired}")
    run(f"DELETE FROM courses WHERE id IN {retired}")


def downgrade() -> None:
    # The retired content and history can't be recreated; nothing to undo.
    pass
