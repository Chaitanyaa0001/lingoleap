"""SQLite engine + session handling.

Every transaction starts with BEGIN IMMEDIATE, so a request takes the write
lock up front. Concurrent requests that touch the same learner (double-clicked
purchases, duplicate lesson completions) are therefore fully serialized, and
the conditional updates in the services become race-free.
"""

from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

engine: Engine
SessionLocal: sessionmaker[Session]


def _configure_sqlite(eng: Engine) -> None:
    @event.listens_for(eng, "connect")
    def _on_connect(dbapi_conn, _record):
        # Let SQLAlchemy emit BEGIN itself (pysqlite's implicit BEGIN is DEFERRED).
        dbapi_conn.isolation_level = None
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.execute("PRAGMA journal_mode=WAL")
        cur.execute("PRAGMA busy_timeout=15000")
        cur.close()

    @event.listens_for(eng, "begin")
    def _on_begin(conn):
        conn.exec_driver_sql("BEGIN IMMEDIATE")


def init_engine(url: str | None = None) -> Engine:
    global engine, SessionLocal
    url = url or get_settings().database_url
    engine = create_engine(url, connect_args={"check_same_thread": False, "timeout": 15})
    if url.startswith("sqlite"):
        _configure_sqlite(engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    return engine


init_engine()


def get_db() -> Iterator[Session]:
    """One transaction per request: commit on success, roll back on error."""
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
