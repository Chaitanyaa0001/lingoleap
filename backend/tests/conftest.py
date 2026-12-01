import os
import shutil
from datetime import datetime, timezone

os.environ["LINGOLEAP_AUTO_MIGRATE"] = "false"
# The suite fires hundreds of requests from one client: the API-wide limit is tested separately.
os.environ["LINGOLEAP_RATE_LIMIT_PER_MINUTE"] = "0"

import pytest
from fastapi.testclient import TestClient

from app.core import clock
from app.database import database
from app.main import app, migrate_and_seed
from app.models import LessonAttempt
from app.services.exercise_service import tokenize

# Tuesday 2026-12-01 10:00 UTC
T0 = datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc)


@pytest.fixture(scope="session")
def template_db(tmp_path_factory):
    path = tmp_path_factory.mktemp("tpl") / "template.db"
    clock.set_now(T0)
    database.init_engine(f"sqlite:///{path}")
    migrate_and_seed(f"sqlite:///{path}")
    database.engine.dispose()
    return path


@pytest.fixture
def db_url(template_db, tmp_path):
    path = tmp_path / "test.db"
    shutil.copy(template_db, path)
    url = f"sqlite:///{path}"
    database.init_engine(url)
    yield url
    database.engine.dispose()


@pytest.fixture
def client(db_url):
    clock.set_now(T0)
    with TestClient(app) as c:
        yield c
    clock.set_now(None)


def full_attempt(attempt_id: str) -> LessonAttempt:
    with database.SessionLocal() as db:
        return db.get(LessonAttempt, attempt_id)


def correct_answer(ex: dict):
    kind = ex["kind"]
    if kind in ("select", "assist"):
        return ex["answer"]
    if kind in ("translate", "listen"):
        return tokenize(ex["answers"][0])
    if kind == "fill":
        return ex["answer"]
    if kind == "type":
        return ex["answers"][0]
    if kind == "match":
        return ex["pairs"]
    if kind == "speak":
        return ex["text"]
    raise AssertionError(kind)


def wrong_answer(ex: dict):
    kind = ex["kind"]
    if kind in ("select", "assist"):
        return (ex["answer"] + 1) % len(ex["options"])
    if kind in ("translate", "listen"):
        return ["nope"]
    if kind in ("fill", "type"):
        return "zzzz"
    if kind == "match":
        return ex["pairs"][:-1]
    return "completely different words"


def current_exercise(attempt_id: str) -> dict:
    a = full_attempt(attempt_id)
    return next(e for e in a.exercises if e["id"] == a.queue[0])


def answer(client, attempt_id, correct=True, **extra):
    ex = current_exercise(attempt_id)
    value = correct_answer(ex) if correct else wrong_answer(ex)
    return client.post("/lessons/answer", json={"attemptId": attempt_id, "exerciseId": ex["id"], "answer": value, **extra})


def play(client, lesson_id: str, mistakes: int = 0, speaking: bool = False):
    """Start a lesson, answer everything correctly (after `mistakes` wrong answers)."""
    r = client.post("/lessons/start", json={"lessonId": lesson_id, "speaking": speaking})
    assert r.status_code == 200, r.text
    attempt_id = r.json()["attemptId"]
    for _ in range(mistakes):
        assert answer(client, attempt_id, correct=False).status_code == 200
    for _ in range(40):
        if not full_attempt(attempt_id).queue:
            break
        res = answer(client, attempt_id)
        assert res.status_code == 200, res.text
    return attempt_id


def complete(client, attempt_id):
    return client.post("/lessons/complete", json={"attemptId": attempt_id})
