"""Protection for a public deployment: rate limits, body size, concurrency, cache size."""

import os
import time

import pytest
from fastapi.testclient import TestClient

from app.core import limits
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.routers import voice
from app.services import voice_service

ORIGIN = {"Origin": "http://localhost:3000"}


@pytest.fixture
def limited_client(db_url, monkeypatch):
    """A fresh app with a tiny API-wide rate limit."""
    from app.main import create_app

    monkeypatch.setenv("LINGOLEAP_RATE_LIMIT_PER_MINUTE", "5")
    get_settings.cache_clear()
    try:
        with TestClient(create_app()) as c:
            yield c
    finally:
        get_settings.cache_clear()


def test_api_rate_limit_returns_429_with_cors(limited_client):
    for _ in range(5):
        assert limited_client.get("/courses", headers=ORIGIN).status_code == 200
    r = limited_client.get("/courses", headers=ORIGIN)
    assert r.status_code == 429
    assert r.json()["error"]["code"] == "RATE_LIMITED"
    assert int(r.headers["retry-after"]) >= 1
    # The browser can read the error (CORS headers are present on the 429 too).
    assert r.headers["access-control-allow-origin"] == "http://localhost:3000"
    # Health checks from the hosting platform are never limited.
    assert limited_client.get("/health").status_code == 200


def test_rate_limiter_window_and_memory_bound():
    rl = limits.RateLimiter(2, window=0.2)
    assert rl.hit("a") is None and rl.hit("a") is None
    assert rl.hit("a") is not None  # third hit inside the window
    assert rl.hit("b") is None  # other visitors aren't affected
    time.sleep(0.25)
    assert rl.hit("a") is None  # window passed
    rl.MAX_KEYS = 10
    for i in range(50):
        rl.hit(f"ip{i}")
    assert len(rl._hits) <= 10


def test_oversized_json_body_is_rejected(client):
    big = '{"theme": "' + "x" * 100_000 + '"}'
    r = client.patch("/me/settings", content=big, headers={"Content-Type": "application/json"})
    assert r.status_code == 413 and r.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


def test_oversized_streamed_body_without_length_is_rejected(client):
    def chunks():
        for _ in range(100):
            yield b"x" * 1024  # 100 KB, sent chunked (no Content-Length)

    r = client.post("/lessons/start", content=chunks(), headers={"Content-Type": "application/json"})
    assert r.status_code == 413 and r.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


def test_oversized_audio_upload_is_rejected(client):
    files = {"audio": ("a.webm", b"x" * (5 * 1024 * 1024), "audio/webm")}
    r = client.post("/voice/transcribe", files=files, data={"lang": "de-DE"})
    assert r.status_code == 413


def test_normal_requests_still_work(client):
    assert client.patch("/me/settings", json={"theme": "dark"}).status_code == 200
    assert client.post("/lessons/start", json={"lessonId": "practice"}).status_code == 200


def test_transcription_rate_limit_per_visitor(client, monkeypatch):
    monkeypatch.setattr(voice, "stt_limiter", limits.RateLimiter(2))
    files = {"audio": ("a.webm", b"not audio", "audio/webm")}
    codes = [client.post("/voice/transcribe", files=files, data={"lang": "de-DE"}).status_code for _ in range(3)]
    assert codes[0] != 429 and codes[1] != 429  # 400 bad audio, or 503 if no model installed
    assert codes[2] == 429


def test_busy_gate_returns_503_instead_of_queueing_forever():
    gate = limits.Gate(1, wait_s=0.05, code="STT_BUSY", message="busy")
    with gate:
        with pytest.raises(AppError) as err:
            with gate:
                pass
    assert err.value.status == 503 and err.value.code == "STT_BUSY"
    with gate:  # released again
        pass


def test_tts_cache_is_size_capped_lru(tmp_path, monkeypatch):
    monkeypatch.setattr(voice_service, "CACHE_DIR", tmp_path)

    class S:
        tts_cache_max_mb = 3

    monkeypatch.setattr(voice_service, "get_settings", lambda: S)
    now = time.time()
    for i in range(5):  # 5 × 1 MB, file 0 is the least recently used
        f = tmp_path / f"{i}.wav"
        f.write_bytes(b"x" * 1024 * 1024)
        os.utime(f, (now + i, now + i))
    voice_service._enforce_cache_limit()
    left = sorted(p.name for p in tmp_path.glob("*.wav"))
    assert left == ["3.wav", "4.wav"]  # oldest evicted down to ≤ 90% of the cap


@pytest.mark.skipif(voice_service.tts_engine("de") is None, reason="no TTS engine installed")
def test_tts_limit_counts_only_newly_generated_audio(client, monkeypatch):
    monkeypatch.setattr(voice, "tts_limiter", limits.RateLimiter(1))
    unique = f"Hallo {time.time_ns()}"
    assert client.get("/voice/tts", params={"text": unique, "lang": "de-DE"}).status_code == 200
    # Replaying cached audio is free...
    assert client.get("/voice/tts", params={"text": unique, "lang": "de-DE"}).status_code == 200
    # ...but generating new audio over the limit is refused.
    r = client.get("/voice/tts", params={"text": unique + " Tschüss", "lang": "de-DE"})
    assert r.status_code == 429 and r.json()["error"]["code"] == "RATE_LIMITED"
