import threading
from datetime import timedelta

from app.core import clock
from app.core.constants import HEART_REGEN_MS
from tests.conftest import T0, answer, complete, play


def me(client):
    return client.get("/me").json()


# ---- hearts --------------------------------------------------------------


def test_heart_regeneration_by_elapsed_time(client):
    client.post("/me/hearts/lose")  # 4 -> 3, anchor stays
    clock.set_now(T0 + timedelta(hours=4, minutes=1))
    assert me(client)["hearts"] == 4
    clock.set_now(T0 + timedelta(hours=12))
    assert me(client)["hearts"] == 5
    clock.set_now(T0 + timedelta(days=3))
    state = me(client)
    assert state["hearts"] == 5 and state["nextHeartAt"] is None  # capped


def test_refresh_count_does_not_regenerate(client):
    client.post("/me/hearts/lose")
    for _ in range(20):
        me(client)
    assert me(client)["hearts"] == 3


def test_lose_heart_never_negative(client):
    for _ in range(8):
        client.post("/me/hearts/lose")
    assert me(client)["hearts"] == 0


def test_next_heart_time(client):
    client.post("/lessons/start", json={"lessonId": "practice"})
    s = me(client)
    assert s["nextHeartAt"] is not None and s["nextHeartAt"] > s["serverTime"] - HEART_REGEN_MS


# ---- shop ----------------------------------------------------------------


def test_refill_purchase(client):
    r = client.post("/shop/purchase", json={"item": "refill"}).json()
    assert r["state"]["hearts"] == 5 and r["state"]["gems"] == 672 - 350
    r = client.post("/shop/purchase", json={"item": "refill"})
    assert r.status_code == 409 and r.json()["error"]["code"] == "HEARTS_FULL"


def test_insufficient_gems(client):
    client.post("/shop/purchase", json={"item": "refill"})  # 322 left
    client.post("/shop/purchase", json={"item": "freeze"})  # 122 left, 2 freezes
    client.post("/me/hearts/lose")
    r = client.post("/shop/purchase", json={"item": "refill"})
    assert r.status_code == 409 and r.json()["error"]["code"] == "INSUFFICIENT_GEMS"
    assert me(client)["gems"] == 122


def test_freeze_limit(client):
    assert client.post("/shop/purchase", json={"item": "freeze"}).status_code == 200
    r = client.post("/shop/purchase", json={"item": "freeze"})
    assert r.status_code == 409 and r.json()["error"]["code"] == "MAX_FREEZES"


def test_duplicate_purchase_request_id(client):
    body = {"item": "boost", "requestId": "abcd-1234-efgh"}
    r1 = client.post("/shop/purchase", json=body).json()
    r2 = client.post("/shop/purchase", json=body).json()
    assert r1["charged"] is True and r2["charged"] is False
    assert me(client)["gems"] == 672 - 100


def test_concurrent_purchases_never_overspend(client):
    codes = []

    def buy(i):
        codes.append(client.post("/shop/purchase", json={"item": "boost", "requestId": f"req-{i:08d}"}).status_code)

    threads = [threading.Thread(target=buy, args=(i,)) for i in range(6)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(codes) == [200] + [409] * 5  # boost already active after the first
    assert me(client)["gems"] == 572


def test_unknown_item_rejected(client):
    assert client.post("/shop/purchase", json={"item": "pizza"}).status_code == 422


def test_boost_doubles_xp_then_expires(client):
    client.post("/shop/purchase", json={"item": "boost"})
    r = complete(client, play(client, "de-u1-n3")).json()["reward"]
    assert r["xp"] == 20 and r["boosted"] is True
    clock.set_now(T0 + timedelta(minutes=16))
    r = complete(client, play(client, "de-u1-n3")).json()["reward"]
    assert r["xp"] == 10 and r["boosted"] is False


# ---- streak --------------------------------------------------------------


def test_streak_extends_once_per_day(client):
    assert me(client)["streak"] == 1  # active yesterday
    r = complete(client, play(client, "practice")).json()["reward"]
    assert r["streakExtended"] is True and r["streak"] == 2
    r = complete(client, play(client, "practice")).json()["reward"]
    assert r["streakExtended"] is False and r["streak"] == 2


def test_streak_resets_after_missed_days_without_freeze(client):
    clock.set_now(T0 + timedelta(days=3))  # 3 missed days, only 1 freeze
    s = me(client)
    assert s["streak"] == 0
    r = complete(client, play(client, "practice")).json()["reward"]
    assert r["streak"] == 1


def test_streak_freeze_covers_missed_day(client):
    clock.set_now(T0 + timedelta(days=1))  # missed today (T0); 1 freeze equipped
    s = me(client)
    assert s["streak"] == 1 and s["streakFreezes"] == 0
    assert clock.key(T0.date()) in s["frozenDays"]
    r = complete(client, play(client, "practice")).json()["reward"]
    assert r["streak"] == 2


def test_local_midnight_boundary(client):
    # 23:30 in Kolkata is still the same local day as 10:00 UTC (15:30 IST)...
    client.patch("/me", json={"timezone": "Asia/Kolkata"})
    complete(client, play(client, "practice"))
    clock.set_now(T0 + timedelta(hours=8))  # 18:00 UTC = 23:30 IST
    r = complete(client, play(client, "practice")).json()["reward"]
    assert r["streakExtended"] is False
    clock.set_now(T0 + timedelta(hours=8, minutes=31))  # 00:01 IST next day
    s = me(client)
    assert s["daily"]["xp"] == 0 and s["practicedToday"] is False
    r = complete(client, play(client, "practice")).json()["reward"]
    assert r["streakExtended"] is True and r["streak"] == 3


def test_invalid_timezone(client):
    assert client.patch("/me", json={"timezone": "Mars/Base"}).status_code == 400


# ---- quests / chests / achievements -------------------------------------


def test_daily_quests_and_claim_once(client):
    r = client.post("/quests/q-xp/claim")
    assert r.status_code == 409 and r.json()["error"]["code"] == "QUEST_INCOMPLETE"
    complete(client, play(client, "practice"))
    quests = {q["id"]: q for q in client.get("/quests").json()}
    assert quests["q-xp"]["complete"] is True and quests["q-lessons"]["progress"] == 1
    gems = me(client)["gems"]
    assert client.post("/quests/q-xp/claim").json()["state"]["gems"] == gems + 10
    assert client.post("/quests/q-xp/claim").status_code == 409


def test_daily_goal_setting_changes_quest(client):
    client.patch("/me/settings", json={"dailyGoal": 30})
    q = client.get("/quests").json()[0]
    assert q["goal"] == 30 and q["title"] == "Earn 30 XP"
    assert client.patch("/me/settings", json={"dailyGoal": 15}).status_code == 422


def test_combo_quest(client):
    complete(client, play(client, "de-u1-n3"))
    q = {q["id"]: q for q in client.get("/quests").json()}["q-combo"]
    assert q["complete"] is True


def test_chest_reward_once(client):
    for _ in range(2):
        complete(client, play(client, "de-u1-n3"))
    gems = me(client)["gems"]
    r = client.post("/chests/de-u1-n4/claim").json()
    assert 20 <= r["gems"] <= 30 and r["state"]["gems"] == gems + r["gems"]
    again = client.post("/chests/de-u1-n4/claim")
    assert again.status_code == 409 and again.json()["error"]["code"] == "ALREADY_CLAIMED"


def test_locked_chest(client):
    r = client.post("/chests/de-u2-n4/claim")
    assert r.status_code == 403
    assert client.post("/chests/de-u1-n1/claim").status_code == 400


def test_achievement_unlock(client):
    before = {a["id"]: a["level"] for a in client.get("/me/achievements").json()}
    assert before["dedicated"] == 1  # 9 lessons ≥ 5
    r = complete(client, play(client, "practice")).json()
    unlocked = {a["id"] for a in r["reward"]["achievements"]}
    assert "dedicated" in unlocked  # 10 lessons → tier 2
    after = {a["id"]: a for a in client.get("/me/achievements").json()}
    assert after["dedicated"]["level"] == 2


# ---- leaderboard ---------------------------------------------------------


def test_leaderboard(client):
    board = client.get("/leaderboard").json()
    assert len(board["users"]) == 30
    assert sum(u["isMe"] for u in board["users"]) == 1
    assert all(u["isDemo"] for u in board["users"] if not u["isMe"])
    assert board["simulated"] is True
    rank0 = board["rank"]
    for _ in range(4):
        complete(client, play(client, "practice"))
    board2 = client.get("/leaderboard").json()
    assert board2["rank"] <= rank0
    assert [u["rank"] for u in board2["users"]] == list(range(1, 31))


def test_week_rollover_promotes(client):
    for _ in range(25):
        complete(client, play(client, "practice"))
    assert client.get("/leaderboard").json()["zone"] == "promotion"
    clock.set_now(T0 + timedelta(days=7))
    s = me(client)
    assert s["league"]["league"]["id"] == "gold"
    assert s["weeklyXp"] == 0


# ---- learner / persistence ----------------------------------------------


def test_profile_and_settings(client):
    s = client.patch("/me", json={"name": "Ana", "username": "ana_learns", "status": "🔥"}).json()
    assert s["profile"]["name"] == "Ana" and s["profile"]["status"] == "🔥"
    assert client.patch("/me", json={"username": "demo_rival_1"}).status_code == 409
    assert client.patch("/me", json={"avatarColor": "red"}).status_code == 422
    assert client.patch("/me/settings", json={"theme": "dark"}).json()["settings"]["theme"] == "dark"
    assert client.patch("/me/settings", json={"theme": "neon"}).status_code == 422


def test_course_enrollment(client):
    s = client.get("/me").json()
    assert s["activeCourse"] == "de" and s["courses"] == ["de"]
    s = client.post("/me/courses", json={"courseId": "de"}).json()  # idempotent
    assert s["activeCourse"] == "de" and s["courses"] == ["de"]
    for retired in ("es", "fr", "zz"):
        assert client.post("/me/courses", json={"courseId": retired}).status_code == 404
    assert client.delete("/me/courses/de").status_code == 409  # last course


def test_reset_does_not_reannounce_achievements(client):
    client.post("/me/reset", json={"mode": "demo"})
    r = complete(client, play(client, "de-u1-n1")).json()  # replay: +5 XP only
    assert all(a["id"] != "sage" or a["tier"] > 3 for a in r["reward"]["achievements"])
    assert {a["id"] for a in r["reward"]["achievements"]} <= {"dedicated"}


def test_reset_blank_and_demo(client):
    s = client.post("/me/reset", json={"mode": "blank"}).json()
    assert s["xp"] == 0 and s["progress"]["de"]["levels"] == {} and s["stats"]["lessons"] == 0
    s = client.post("/me/reset", json={"mode": "demo"}).json()
    assert s["xp"] == 728 and s["progress"]["de"]["levels"]["de-u1-n1"] == 3


def test_invalid_payloads(client):
    assert client.post("/lessons/start", json={}).status_code == 422
    assert client.post("/lessons/start", json={"lessonId": "de-u1-n3", "extra": 1}).status_code == 422
    assert client.post("/lessons/answer", json={"attemptId": "x"}).status_code == 422
    r = client.post("/me/reset", json={"mode": "everything"})
    assert r.status_code == 422 and r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_progress_persists_across_restart(db_url):
    from fastapi.testclient import TestClient

    from app.database import database
    from app.main import app

    clock.set_now(T0)
    with TestClient(app) as c:
        complete(c, play(c, "de-u1-n3"))
        before = c.get("/me").json()
    # Simulate a backend restart: drop every pooled connection, reconnect.
    database.engine.dispose()
    database.init_engine(db_url)
    with TestClient(app) as c:
        after = c.get("/me").json()
    for key in ("xp", "gems", "hearts", "streak", "progress", "daily", "stats", "courses", "settings"):
        assert after[key] == before[key], key
    clock.set_now(None)
