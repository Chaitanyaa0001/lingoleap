import pytest

from app.services import voice_service

needs_tts = pytest.mark.skipif(voice_service.tts_engine("de") is None, reason="no TTS engine installed")
needs_stt = pytest.mark.skipif(voice_service.stt_engine() is None, reason="Whisper model not installed (python -m app.voice_setup)")


def test_capabilities(client):
    caps = client.get("/voice/capabilities").json()
    assert set(caps["tts"]) == {"de"}
    assert "stt" in caps


def test_tts_validation(client):
    assert client.get("/voice/tts", params={"text": "hallo", "lang": "es-ES"}).status_code == 400
    assert client.get("/voice/tts", params={"text": "", "lang": "de-DE"}).status_code == 422
    assert client.get("/voice/tts", params={"text": "x" * 500, "lang": "de-DE"}).status_code == 422


@needs_tts
def test_tts_returns_wav(client):
    r = client.get("/voice/tts", params={"text": "Hallo", "lang": "de-DE"})
    assert r.status_code == 200
    assert r.headers["content-type"] == "audio/wav"
    assert r.content[:4] == b"RIFF"


def test_transcribe_validation(client):
    files = {"audio": ("a.webm", b"", "audio/webm")}
    assert client.post("/voice/transcribe", files=files, data={"lang": "de-DE"}).status_code == 400
    big = {"audio": ("a.webm", b"0" * (voice_service.MAX_AUDIO_BYTES + 10), "audio/webm")}
    assert client.post("/voice/transcribe", files=big, data={"lang": "de-DE"}).status_code == 413
    assert client.post("/voice/transcribe", files={"audio": ("a.webm", b"x", "audio/webm")}, data={"lang": "xx"}).status_code == 400


@needs_tts
@needs_stt
def test_tts_to_stt_round_trip(client):
    wav = client.get("/voice/tts", params={"text": "Einen Kaffee, bitte.", "lang": "de-DE"}).content
    r = client.post("/voice/transcribe", files={"audio": ("a.wav", wav, "audio/wav")}, data={"lang": "de-DE"})
    assert r.status_code == 200, r.text
    check = client.post("/voice/pronunciation", json={"expected": "Einen Kaffee, bitte.", "transcript": r.json()["transcript"]}).json()
    assert check["correct"] is True


@needs_stt
def test_garbage_audio_is_rejected(client):
    r = client.post("/voice/transcribe", files={"audio": ("a.webm", b"not audio at all", "audio/webm")}, data={"lang": "de-DE"})
    assert r.status_code == 400 and r.json()["error"]["code"] == "BAD_AUDIO"


def test_speech_scoring_is_fuzzy():
    from app.services.exercise_service import check_speech

    assert check_speech("Ich will Brut.", "Ich will Brot.").correct  # one misheard vowel
    assert not check_speech("ich bin", "Ich will Brot.").correct
    assert not check_speech("", "Ich will Brot.").correct
