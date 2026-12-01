import json

from app.database.seed import SEED_FILE


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_course_list(client):
    data = client.get("/courses").json()
    assert [c["id"] for c in data] == ["de"]
    assert data[0]["language"] == "German" and data[0]["unitCount"] == 5


def test_course_detail_matches_original_content(client):
    source = {c["id"]: c for c in json.loads(SEED_FILE.read_text())}
    for cid in ("de",):
        course = client.get(f"/courses/{cid}").json()
        src = source[cid]
        assert course["ttsLang"] == src["ttsLang"]
        assert len(course["sounds"]) == len(src["sounds"])
        for u, su in zip(course["units"], src["units"], strict=True):
            assert u["id"] == su["id"] and u["title"] == su["title"]
            assert [n["id"] for n in u["nodes"]] == [n["id"] for n in su["nodes"]]
            assert [(n["kind"], n["levels"]) for n in u["nodes"]] == [
                ("lesson", 3), ("story", 1), ("lesson", 3), ("chest", 1), ("listen", 2), ("lesson", 2), ("trophy", 1)
            ]
            assert u["vocab"] == su["vocab"]
            for s, ss in zip(u["sentences"], su["sentences"], strict=True):
                assert s["target"] == ss["target"]
                assert s["altEnglish"] == ss.get("altEnglish", [])


def test_course_detail_query_returns_full_content(client):
    data = client.get("/courses?detail=true").json()
    assert len(data[0]["units"][0]["vocab"]) == 8


def test_invalid_course(client):
    r = client.get("/courses/xx")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "NOT_FOUND"
