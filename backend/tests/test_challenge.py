"""Timed challenge: no heart loss, +20 XP, and a deadline enforced by the server."""

from datetime import timedelta

from app.core import clock
from app.core.constants import CHALLENGE_GRACE_MS, CHALLENGE_TIME_MS, XP_CHALLENGE
from tests.conftest import T0, answer, complete, full_attempt, play


def test_challenge_session_is_timed_and_audio_free(client):
    r = client.post("/lessons/start", json={"lessonId": "challenge", "speaking": True}).json()
    assert r["timeLimitMs"] == CHALLENGE_TIME_MS and r["title"] == "Timed challenge" and r["isPractice"]
    assert len(r["exercises"]) == 10
    assert not {e["kind"] for e in r["exercises"]} & {"listen", "speak"}
    # Regular lessons aren't timed.
    assert client.post("/lessons/start", json={"lessonId": "de-u1-n3"}).json()["timeLimitMs"] is None


def test_challenge_in_time_pays_xp_without_costing_hearts(client):
    before = client.get("/me").json()
    attempt = play(client, "challenge", mistakes=2)
    clock.set_now(T0 + timedelta(milliseconds=CHALLENGE_TIME_MS - 1_000))
    r = complete(client, attempt).json()
    assert r["reward"]["xp"] == XP_CHALLENGE
    assert r["state"]["hearts"] >= before["hearts"]  # never loses hearts (and practice can earn one)
    assert r["state"]["xp"] == before["xp"] + XP_CHALLENGE


def test_answers_after_the_deadline_are_rejected(client):
    attempt = client.post("/lessons/start", json={"lessonId": "challenge"}).json()["attemptId"]
    assert answer(client, attempt).status_code == 200
    clock.set_now(T0 + timedelta(milliseconds=CHALLENGE_TIME_MS + CHALLENGE_GRACE_MS + 1))
    r = answer(client, attempt)
    assert r.status_code == 409 and r.json()["error"]["code"] == "TIME_UP"


def test_completing_after_the_deadline_pays_nothing(client):
    before = client.get("/me").json()["xp"]
    attempt = play(client, "challenge")
    assert not full_attempt(attempt).queue
    clock.set_now(T0 + timedelta(milliseconds=CHALLENGE_TIME_MS + CHALLENGE_GRACE_MS + 1))
    r = complete(client, attempt)
    assert r.status_code == 409 and r.json()["error"]["code"] == "TIME_UP"
    assert client.get("/me").json()["xp"] == before
