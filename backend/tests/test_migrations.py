"""The German-only data migration on a database that still has Spanish and French."""

import sqlite3

from alembic import command
from alembic.config import Config

from app.main import SERVER_DIR


def _alembic(url: str) -> Config:
    cfg = Config(str(SERVER_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(SERVER_DIR / "alembic"))
    cfg.set_main_option("sqlalchemy.url", url)
    cfg.attributes["configure_logger"] = False
    return cfg


def test_german_only_migration(tmp_path):
    path = tmp_path / "old.db"
    cfg = _alembic(f"sqlite:///{path}")
    command.upgrade(cfg, "a0850c454c39")  # schema before the migration

    con = sqlite3.connect(path)
    con.execute("PRAGMA foreign_keys = ON")
    rows = {
        "courses": [("es", "Spanish", "es-ES", "x", 0), ("fr", "French", "fr-FR", "x", 1), ("de", "German", "de-DE", "x", 2)],
        "units": [(f"{c}-u1", c, 1, 1, 0, "t", "d", "green") for c in ("es", "fr", "de")],
        "path_nodes": [(f"{c}-u1-n1", f"{c}-u1", 0, "lesson", "t", 3) for c in ("es", "fr", "de")]
        + [("es-u1-n2", "es-u1", 1, "chest", "t", 1)],
        "vocab": [(f"{c}-u1-v1", f"{c}-u1", 0, "w", "w", "x") for c in ("es", "fr", "de")],
        "sentences": [(f"{c}-u1-s1", f"{c}-u1", 0, "s", "s") for c in ("es", "fr", "de")],
        "sentence_alternatives": [(f"{c}-u1-s1-e1", f"{c}-u1-s1", "english", 0, "a") for c in ("es", "de")],
        "guide_tips": [(f"{c}-u1-t1", f"{c}-u1", 0, "t", "b") for c in ("es", "de")],
        "course_sounds": [(f"{c}-snd1", c, 0, "a", "b", "c") for c in ("es", "de")],
    }
    for table, values in rows.items():
        marks = ",".join("?" * len(values[0]))
        con.executemany(f"INSERT INTO {table} VALUES ({marks})", values)

    cols = "id, name, username, avatar_color, timezone, joined_at, demo_week_xp, is_demo_learner, active_course_id, " \
           "xp_total, gems, hearts, hearts_updated_at, streak, longest_streak, streak_freezes, league_id, top3_finishes"
    con.execute(f"INSERT INTO users ({cols}) VALUES (1,'A','a','#000000','UTC',0,0,1,'es',120,50,5,0,3,3,0,'silver',0)")
    con.execute(f"INSERT INTO users ({cols}) VALUES (2,'B','b','#000000','UTC',0,0,0,'de',10,0,5,0,0,0,0,'silver',0)")
    con.execute(f"INSERT INTO users ({cols}) VALUES (3,'R','r','#000000','UTC',0,0,0,NULL,0,0,5,0,0,0,0,'silver',0)")
    con.executemany("INSERT INTO enrollments VALUES (?,?,?)", [(1, "es", 0), (1, "fr", 1), (2, "de", 0), (2, "fr", 1)])
    con.executemany("INSERT INTO node_progress VALUES (?,?,?,?)", [(1, "es-u1-n1", 3, 0), (1, "de-u1-n1", 1, 0)])
    con.execute("INSERT INTO chest_claims VALUES (1,'es-u1-n2',25,0)")
    con.execute("INSERT INTO mistakes (user_id, course_id, prompt, solution, created_at) VALUES (1,'es','p','s',0)")
    con.execute(
        "INSERT INTO lesson_attempts (id, user_id, course_id, node_id, lesson_id, mode, level, is_practice, is_replay, status, "
        "exercises, queue, total, solved, answers, mistakes, combo, best_combo, started_at, xp_earned, heart_granted) "
        "VALUES ('x',1,'es','es-u1-n1','es-u1-n1','lesson',0,0,0,'completed','[]','[]',1,1,1,0,0,0,0,10,0)"
    )
    con.execute("INSERT INTO daily_activity VALUES (1,'2026-11-30',120,3,1,4,0)")
    con.commit()
    con.close()

    command.upgrade(cfg, "head")

    con = sqlite3.connect(path)
    q = lambda sql: con.execute(sql).fetchall()  # noqa: E731
    assert q("SELECT id FROM courses") == [("de",)]
    for table in ("units", "path_nodes", "vocab", "sentences", "sentence_alternatives", "guide_tips", "course_sounds"):
        ids = [r[0] for r in q(f"SELECT id FROM {table}")]
        assert ids and all(i.startswith("de-") for i in ids), table
    # Learners moved to German; history for retired courses removed, no orphans.
    assert q("SELECT id, active_course_id FROM users ORDER BY id") == [(1, "de"), (2, "de"), (3, None)]
    assert sorted(q("SELECT user_id, course_id FROM enrollments")) == [(1, "de"), (2, "de")]
    assert q("SELECT node_id FROM node_progress") == [("de-u1-n1",)]
    assert q("SELECT COUNT(*) FROM chest_claims") == [(0,)]
    assert q("SELECT COUNT(*) FROM mistakes") == [(0,)]
    assert q("SELECT COUNT(*) FROM lesson_attempts") == [(0,)]
    # Account-wide progress is kept.
    assert q("SELECT xp_total, streak, gems FROM users WHERE id = 1") == [(120, 3, 50)]
    assert q("SELECT xp FROM daily_activity") == [(120,)]
    assert q("PRAGMA foreign_key_check") == []
    con.close()


def test_seed_retires_courses_missing_from_seed_file(client):
    """A course re-added by an older seed is removed again on the next seed run."""
    from app.database import database
    from app.database.seed import seed_content
    from app.models import Course, Enrollment, NodeProgress, PathNode, Unit, User

    with database.SessionLocal() as db:
        db.add(Course(id="es", language="Spanish", tts_lang="es-ES", learners="x", position=9))
        db.add(Unit(id="es-u1", course_id="es", section=1, number=1, position=0, title="t", description="d", color="green"))
        db.add(PathNode(id="es-u1-n1", unit_id="es-u1", position=0, kind="lesson", title="t", levels=3))
        db.flush()
        db.add(Enrollment(user_id=1, course_id="es", enrolled_at=0))
        db.add(NodeProgress(user_id=1, node_id="es-u1-n1", levels_completed=1, updated_at=0))
        db.get(User, 1).active_course_id = "es"
        db.commit()

        seed_content(db)
        db.commit()

        assert db.get(Course, "es") is None and db.get(Unit, "es-u1") is None
        assert db.get(NodeProgress, (1, "es-u1-n1")) is None
        assert db.get(User, 1).active_course_id == "de"
    s = client.get("/me").json()
    assert s["activeCourse"] == "de" and s["courses"] == ["de"]
    assert [c["id"] for c in client.get("/courses").json()] == ["de"]
