from app.core.constants import XP_LESSON
from tests.conftest import complete, play


def status(client, course="de"):
    return client.get(f"/me/progress/{course}").json()["status"]


def test_seeded_path_state(client):
    s = status(client)
    assert s["de-u1-n1"] == "completed" and s["de-u1-n2"] == "completed"
    assert s["de-u1-n3"] == "active"
    assert s["de-u1-n4"] == "locked"  # chest after the active lesson
    assert s["de-u2-n1"] == "locked"


def test_fresh_learner_first_node_unlocked(client):
    client.post("/me/reset", json={"mode": "blank"})
    s = status(client)
    assert s["de-u1-n1"] == "active"
    assert all(v == "locked" for k, v in s.items() if k != "de-u1-n1")


def test_locked_node_cannot_be_started(client):
    r = client.post("/lessons/start", json={"lessonId": "de-u1-n5"})
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "NODE_LOCKED"


def test_completion_unlocks_next_and_chest_does_not_block(client):
    for _ in range(2):  # de-u1-n3 has 3 levels, 1 already done
        assert complete(client, play(client, "de-u1-n3")).status_code == 200
    s = status(client)
    assert s["de-u1-n3"] == "completed"
    assert s["de-u1-n4"] == "active"  # chest claimable
    assert s["de-u1-n5"] == "active"  # ...and the next lesson is open without claiming it
    path = client.get("/me/learning-path/de").json()
    assert path["currentNodeId"] == "de-u1-n5"


def test_level_progress_and_xp(client):
    before = client.get("/me").json()
    r = complete(client, play(client, "de-u1-n3"))
    assert r.json()["reward"]["xp"] == XP_LESSON
    state = r.json()["state"]
    assert state["progress"]["de"]["levels"]["de-u1-n3"] == 2
    assert state["xp"] == before["xp"] + XP_LESSON


def test_invalid_node(client):
    r = client.post("/lessons/start", json={"lessonId": "de-u9-n1"})
    assert r.status_code == 404


def test_chest_cannot_be_started_as_lesson(client):
    assert client.post("/lessons/start", json={"lessonId": "de-u1-n4"}).status_code == 400
