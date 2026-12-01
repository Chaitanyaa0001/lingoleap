import threading

from app.core.constants import XP_PRACTICE, XP_REPLAY, XP_TROPHY
from app.services import exercise_service
from tests.conftest import answer, complete, current_exercise, full_attempt, play


def start(client, lesson="de-u1-n3", **kw):
    r = client.post("/lessons/start", json={"lessonId": lesson, **kw})
    assert r.status_code == 200, r.text
    return r.json()


def test_start_hides_answers(client):
    data = start(client)
    assert 8 <= data["total"] <= 10
    for ex in data["exercises"]:
        assert "answer" not in ex and "answers" not in ex


def test_correct_answer(client):
    a = start(client)["attemptId"]
    r = answer(client, a).json()
    assert r["correct"] is True and r["solved"] == 1 and r["combo"] == 1


def test_incorrect_answer_costs_heart_and_requeues(client):
    a = start(client)["attemptId"]
    ex = current_exercise(a)
    r = answer(client, a, correct=False).json()
    assert r["correct"] is False and r["penalized"] is True
    assert r["hearts"] == 3  # demo learner starts with 4
    assert r["queue"][-1] == ex["id"]
    assert client.get("/me").json()["mistakes"][0]["prompt"]


def test_invalid_exercise_and_order(client):
    a = start(client)["attemptId"]
    r = client.post("/lessons/answer", json={"attemptId": a, "exerciseId": "e99", "answer": 0})
    assert r.status_code == 404
    r = client.post("/lessons/answer", json={"attemptId": a, "exerciseId": "e2", "answer": 0})
    assert r.status_code == 409 and r.json()["error"]["code"] == "EXERCISE_OUT_OF_ORDER"


def test_invalid_answer_type(client):
    a = start(client)["attemptId"]
    ex = current_exercise(a)
    bad = "text" if ex["kind"] in ("select", "assist") else 5
    r = client.post("/lessons/answer", json={"attemptId": a, "exerciseId": ex["id"], "answer": bad})
    assert r.status_code == 422


def test_cannot_complete_unfinished_or_unknown(client):
    a = start(client)["attemptId"]
    r = complete(client, a)
    assert r.status_code == 409 and r.json()["error"]["code"] == "LESSON_NOT_FINISHED"
    assert complete(client, "nope").status_code == 404


def test_abandon(client):
    a = start(client)["attemptId"]
    assert client.post("/lessons/abandon", json={"attemptId": a}).status_code == 200
    assert full_attempt(a).status == "abandoned"
    r = answer(client, a)
    assert r.status_code == 409


def test_duplicate_completion_pays_once(client):
    a = play(client, "de-u1-n3")
    xp0 = client.get("/me").json()["xp"]
    r1, r2 = complete(client, a), complete(client, a)
    assert r1.status_code == r2.status_code == 200
    assert r2.json()["alreadyCompleted"] is True
    assert r2.json()["reward"] == r1.json()["reward"]
    assert client.get("/me").json()["xp"] == xp0 + 10


def test_concurrent_completion_pays_once(client):
    a = play(client, "de-u1-n3")
    xp0 = client.get("/me").json()["xp"]
    results = []

    def go():
        results.append(complete(client, a).status_code)

    threads = [threading.Thread(target=go) for _ in range(5)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert results == [200] * 5
    assert client.get("/me").json()["xp"] == xp0 + 10


def test_mistake_answered_again_then_complete(client):
    a = play(client, "de-u1-n3", mistakes=1)
    r = complete(client, a).json()["reward"]
    assert r["perfect"] is False and r["accuracy"] < 100


def test_practice_mode_no_hearts_lost_and_heart_gained(client):
    a = play(client, "practice", mistakes=2)
    assert client.get("/me").json()["hearts"] == 4
    r = complete(client, a).json()
    assert r["reward"]["xp"] == XP_PRACTICE and r["reward"]["heartGained"] is True
    assert r["state"]["hearts"] == 5
    # confirming the practice heart again is idempotent
    assert client.post("/me/hearts/practice", json={"attemptId": a}).json()["hearts"] == 5


def test_replay_completed_node_gives_5xp_without_progress(client):
    r = complete(client, play(client, "de-u1-n1")).json()
    assert r["reward"]["xp"] == XP_REPLAY
    assert r["state"]["progress"]["de"]["levels"]["de-u1-n1"] == 3


def test_trophy_xp_and_review_scope(client):
    from app.database import database
    from app.models import ChestClaim, NodeProgress

    with database.SessionLocal() as db:
        for n, lv in (("de-u1-n3", 3), ("de-u1-n5", 2), ("de-u1-n6", 2)):
            row = db.get(NodeProgress, (1, n)) or NodeProgress(user_id=1, node_id=n, updated_at=0)
            row.levels_completed = lv
            db.merge(row)
        db.add(ChestClaim(user_id=1, node_id="de-u1-n4", gems=25, claimed_at=0))
        db.commit()
    r = complete(client, play(client, "de-u1-n7")).json()
    assert r["reward"]["xp"] == XP_TROPHY
    assert r["state"]["progress"]["de"]["status"]["de-u2-n1"] == "active"
    assert r["state"]["progress"]["de"]["unitsCompleted"] == 1


def test_out_of_hearts_blocks_answers_and_start(client):
    a = start(client)["attemptId"]
    last = None
    for _ in range(4):
        last = answer(client, a, correct=False).json()
    assert last["hearts"] == 0 and last["failed"] is True
    r = answer(client, a)
    assert r.status_code == 409 and r.json()["error"]["code"] == "OUT_OF_HEARTS"
    assert client.post("/lessons/start", json={"lessonId": "de-u1-n3"}).status_code == 409
    # refill and continue
    client.post("/shop/purchase", json={"item": "refill"})
    assert answer(client, a).status_code == 200


def test_skip_counts_as_wrong(client):
    a = start(client)["attemptId"]
    ex = current_exercise(a)
    r = client.post("/lessons/answer", json={"attemptId": a, "exerciseId": ex["id"], "action": "skip"}).json()
    assert r["correct"] is False and r["penalized"] is True


def test_listening_disabled_converts_to_translate(client):
    client.patch("/me/settings", json={"listening": False})
    for lesson in ("de-u1-n3", "practice"):
        kinds = {e["kind"] for e in start(client, lesson)["exercises"]}
        assert "listen" not in kinds


def test_cant_listen_now_drops_exercise(client):
    a = start(client, "practice")["attemptId"]
    att = full_attempt(a)
    # move to the listening exercise by answering correctly
    while current_exercise(a)["kind"] != "listen":
        answer(client, a)
    ex = current_exercise(a)
    r = client.post("/lessons/answer", json={"attemptId": a, "exerciseId": ex["id"], "action": "unavailable"}).json()
    assert r["skipped"] is True and r["total"] == att.total - 1
    assert client.get("/me").json()["settings"]["listening"] is False


def test_match_requires_all_pairs(client):
    a = start(client, "practice")["attemptId"]
    while current_exercise(a)["kind"] != "match":
        answer(client, a)
    ex = current_exercise(a)
    r = answer(client, a, correct=False).json()  # one pair missing
    assert r["correct"] is False and r["queue"][-1] == ex["id"]


def test_speaking_exercises_when_supported(client):
    data = start(client, "pronunciation", speaking=True)
    assert any(e["kind"] == "speak" for e in data["exercises"])
    a = data["attemptId"]
    while current_exercise(a)["kind"] != "speak":
        answer(client, a)
    r = answer(client, a, correct=False).json()
    assert r["correct"] is False and r["penalized"] is False  # approximate: never costs hearts
    assert r["score"] is not None


def test_answer_checker_tolerance():
    check = exercise_service._check_typed
    assert check("der kase ist gut", ["Der Käse ist gut."]).note == "Pay attention to the accents."
    assert check("Der Käse ist guut.", ["Der Käse ist gut."]).note == "You have a typo."
    assert check("  DER KÄSE   ist gut ", ["Der Käse ist gut."]).correct
    assert not check("Wasser, bitte", ["Der Käse ist gut."]).correct
    speech = exercise_service.check_speech
    assert speech("der kase ist gut", "Der Käse ist gut.").correct
    assert not speech("hallo", "Der Käse ist gut.").correct


def test_duplicate_start_reuses_the_fresh_session(client):
    """React dev mode starts a lesson twice; both calls must get the same live session."""
    from datetime import timedelta

    from app.core import clock
    from tests.conftest import T0

    a = client.post("/lessons/start", json={"lessonId": "de-u1-n3"}).json()["attemptId"]
    b = client.post("/lessons/start", json={"lessonId": "de-u1-n3"}).json()["attemptId"]
    assert a == b and full_attempt(a).status == "active"
    assert answer(client, a).status_code == 200
    # Once the learner has answered, starting again is a real restart.
    c = client.post("/lessons/start", json={"lessonId": "de-u1-n3"}).json()["attemptId"]
    assert c != a and full_attempt(a).status == "abandoned"
    # A different lesson, or a start after the window, is always new.
    d = client.post("/lessons/start", json={"lessonId": "practice"}).json()["attemptId"]
    assert d != c
    clock.set_now(T0 + timedelta(seconds=11))
    e = client.post("/lessons/start", json={"lessonId": "practice"}).json()["attemptId"]
    assert e != d
