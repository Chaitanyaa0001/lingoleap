"""Voice: text-to-speech and speech-to-text, free and fully local.

The browser's Web Speech API is used when it works, but it's missing or
broken in many browsers (Firefox has no recognition; Brave blocks Google's
recognition service; Chromium on Linux has no TTS voices by default). The
server therefore provides fallbacks that work in every browser:

* TTS:  Piper (open-source neural voices), else the espeak-ng CLI.
* STT:  faster-whisper (open-source Whisper, runs on CPU).

No audio is sent to any third party. Models live in `server/voice_models/`
(see `python -m app.voice_setup`). Browser speech recognition is still an
approximate practice aid, not a pronunciation assessment.
"""

from __future__ import annotations

import hashlib
import io
import logging
import os
import shutil
import subprocess
import tempfile
import threading
import wave
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import SERVER_DIR, get_settings
from app.services import course_service, exercise_service

log = logging.getLogger("lingoleap.voice")

MODELS_DIR = SERVER_DIR / "voice_models"
CACHE_DIR = SERVER_DIR / ".voice_cache"

# Piper voice per course language (downloaded by app.voice_setup).
PIPER_VOICES = {
    "de": "de_DE-thorsten-medium",
}
ESPEAK_VOICES = {"de": "de"}
SUPPORTED_LANGS = set(PIPER_VOICES)

MAX_TTS_CHARS = 200
MAX_AUDIO_BYTES = 3 * 1024 * 1024  # ~a few seconds of compressed speech


class VoiceUnavailable(RuntimeError):
    pass


def lang_code(tag: str) -> str:
    return tag.lower().replace("_", "-").split("-")[0]


# --------------------------------------------------------------------------
# Text to speech
# --------------------------------------------------------------------------

_piper_cache: dict[str, object] = {}
_piper_lock = threading.Lock()


def _piper_model(lang: str) -> Path | None:
    name = PIPER_VOICES.get(lang)
    if not name:
        return None
    path = MODELS_DIR / "piper" / f"{name}.onnx"
    return path if path.exists() and path.with_suffix(".onnx.json").exists() else None


def _piper_available(lang: str) -> bool:
    if not _piper_model(lang):
        return False
    try:
        import piper  # noqa: F401
    except ImportError:
        return False
    return True


def tts_engine(lang: str) -> str | None:
    if _piper_available(lang):
        return "piper"
    if shutil.which("espeak-ng") and lang in ESPEAK_VOICES:
        return "espeak-ng"
    return None


def _piper_wav(text: str, lang: str, slow: bool) -> bytes:
    from piper import PiperVoice, SynthesisConfig

    with _piper_lock:
        voice = _piper_cache.get(lang)
        if voice is None:
            voice = PiperVoice.load(str(_piper_model(lang)))
            _piper_cache[lang] = voice
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav:
        voice.synthesize_wav(text, wav, syn_config=SynthesisConfig(length_scale=1.6 if slow else 1.0))
    return buf.getvalue()


def _espeak_wav(text: str, lang: str, slow: bool) -> bytes:
    with tempfile.NamedTemporaryFile(suffix=".wav") as out:
        subprocess.run(
            ["espeak-ng", "-v", ESPEAK_VOICES[lang], "-s", "110" if slow else "155", "-w", out.name, "--", text],
            check=True,
            timeout=15,
            capture_output=True,
        )
        return Path(out.name).read_bytes()


def _cache_path(text: str, tag: str, slow: bool) -> tuple[Path, str, str, str]:
    text = text.strip()[:MAX_TTS_CHARS]
    lang = lang_code(tag)
    engine = tts_engine(lang)
    if not text or not engine:
        raise VoiceUnavailable(f"No text-to-speech engine for '{tag}'")
    key = hashlib.sha1(f"{engine}|{lang}|{slow}|{text}".encode()).hexdigest()
    return CACHE_DIR / f"{key}.wav", text, lang, engine


def cached_audio(text: str, tag: str, slow: bool = False) -> bytes | None:
    """Cached WAV, or None if it must be generated. Reading marks it as recently used."""
    path, *_ = _cache_path(text, tag, slow)
    try:
        audio = path.read_bytes()
    except FileNotFoundError:
        return None
    try:
        os.utime(path)  # LRU: keep frequently played sentences
    except OSError:
        pass
    return audio


_cache_lock = threading.Lock()


def _enforce_cache_limit() -> None:
    """Delete the least recently used files when the cache is over its size limit."""
    limit = get_settings().tts_cache_max_mb * 1024 * 1024
    with _cache_lock:
        files = []
        for f in CACHE_DIR.glob("*.wav"):
            try:
                st = f.stat()
            except FileNotFoundError:
                continue
            files.append((st.st_mtime, st.st_size, f))
        total = sum(size for _, size, _ in files)
        if total <= limit:
            return
        for _, size, f in sorted(files):  # oldest first
            f.unlink(missing_ok=True)
            total -= size
            if total <= limit * 0.9:  # leave headroom so we don't prune on every write
                break


def synthesize(text: str, tag: str, slow: bool = False) -> bytes:
    """WAV audio for `text` in the given language. Cached on disk (size-capped, LRU)."""
    path, text, lang, engine = _cache_path(text, tag, slow)
    try:
        return path.read_bytes()
    except FileNotFoundError:
        pass
    audio = _piper_wav(text, lang, slow) if engine == "piper" else _espeak_wav(text, lang, slow)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(f".{threading.get_ident()}.tmp")
    tmp.write_bytes(audio)
    tmp.replace(path)  # atomic: a concurrent reader never sees a half-written file
    _enforce_cache_limit()
    return audio


# --------------------------------------------------------------------------
# Speech to text
# --------------------------------------------------------------------------

_whisper = None
_whisper_lock = threading.Lock()


def _whisper_dir() -> Path:
    return MODELS_DIR / "whisper" / get_settings().whisper_model


def stt_engine() -> str | None:
    if not get_settings().whisper_model:
        return None
    try:
        import faster_whisper  # noqa: F401
    except ImportError:
        return None
    return "whisper" if (_whisper_dir() / "model.bin").exists() else None


def _model():
    global _whisper
    with _whisper_lock:
        if _whisper is None:
            from faster_whisper import WhisperModel

            _whisper = WhisperModel(str(_whisper_dir()), device="cpu", compute_type="int8")
        return _whisper


def transcribe(audio: bytes, tag: str) -> str:
    """Transcribe a short recording (webm/ogg/wav/mp4) in the given language.

    Whisper is reliable on short sentences but often mishears a single
    isolated word, so the UI always asks learners to say sentences.
    """
    if not stt_engine():
        raise VoiceUnavailable("Speech recognition model is not installed")
    with tempfile.NamedTemporaryFile(suffix=".audio") as f:
        f.write(audio)
        f.flush()
        segments, _ = _model().transcribe(
            f.name,
            language=lang_code(tag),
            beam_size=5,
            # Trim long silences (avoids hallucinations) without clipping short words.
            vad_filter=True,
            vad_parameters={"speech_pad_ms": 500, "min_silence_duration_ms": 800},
            condition_on_previous_text=False,
            # Deliberately no hint of the expected answer: that would inflate scores.
        )
        return " ".join(s.text.strip() for s in segments).strip()


# --------------------------------------------------------------------------
# API helpers
# --------------------------------------------------------------------------


def capabilities() -> dict:
    return {
        "tts": {lang: tts_engine(lang) for lang in sorted(SUPPORTED_LANGS)},
        "stt": stt_engine(),
    }


def voice_config(db: Session) -> list[dict]:
    return [
        {"courseId": c.id, "language": c.language, "ttsLang": c.tts_lang, "serverTts": tts_engine(lang_code(c.tts_lang))}
        for c in course_service.list_courses(db)
    ]


def check_pronunciation(expected: str, transcript: str) -> dict:
    r = exercise_service.check_speech(transcript, expected)
    return {"correct": r.correct, "score": r.score, "note": r.note, "transcript": transcript, "expected": expected}
