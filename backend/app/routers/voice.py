"""Voice endpoints: free, local TTS (Piper / espeak-ng) and STT (Whisper).

None of these endpoints open a database transaction: inference can take a
second or two and must not hold the SQLite write lock.
"""

from fastapi import APIRouter, File, Form, Query, Request, Response, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.core.exceptions import AppError, bad_request
from app.core.limits import Gate, RateLimiter, client_ip
from app.routers.deps import DB
from app.schemas.lesson import PronunciationOut, PronunciationRequest
from app.services import voice_service

router = APIRouter(prefix="/voice", tags=["voice"])

_settings = get_settings()
# Per-visitor limits on the expensive work, and a cap on jobs running at once.
stt_limiter = RateLimiter(_settings.stt_per_minute)
tts_limiter = RateLimiter(_settings.tts_per_minute)
stt_gate = Gate(_settings.stt_concurrency, _settings.voice_queue_wait_seconds, "STT_BUSY",
                "Speech checking is busy right now. Please try again in a moment.")
tts_gate = Gate(_settings.tts_concurrency, _settings.voice_queue_wait_seconds, "TTS_BUSY",
                "Audio is busy right now. Please try again in a moment.")


def _transcribe(data: bytes, lang: str) -> str:
    with stt_gate:
        return voice_service.transcribe(data, lang)


def _synthesize(text: str, lang: str, slow: bool) -> bytes:
    with tts_gate:
        return voice_service.synthesize(text, lang, slow)


def _lang(tag: str) -> str:
    if voice_service.lang_code(tag) not in voice_service.SUPPORTED_LANGS:
        raise bad_request("UNSUPPORTED_LANGUAGE", f"Unsupported language '{tag}'")
    return tag


@router.get("/capabilities")
def capabilities():
    """Which server engines are installed: `tts` per language and `stt`."""
    return voice_service.capabilities()


@router.get("/languages")
def voice_languages(db: DB):
    """BCP-47 language per course (used to pick browser voices)."""
    return voice_service.voice_config(db)


@router.get("/tts", responses={200: {"content": {"audio/wav": {}}}})
async def tts(
    request: Request,
    text: str = Query(min_length=1, max_length=voice_service.MAX_TTS_CHARS),
    lang: str = Query(min_length=2, max_length=10),
    slow: bool = False,
):
    """Speak `text` in `lang` (de-DE). Returns WAV, cached."""
    _lang(lang)
    try:
        audio = await run_in_threadpool(voice_service.cached_audio, text, lang, slow)
        if audio is None:  # only newly generated audio costs CPU and disk, so only that is limited
            tts_limiter.check(client_ip(request), "audio requests")
            audio = await run_in_threadpool(_synthesize, text, lang, slow)
    except voice_service.VoiceUnavailable as exc:
        raise AppError(503, "TTS_UNAVAILABLE", str(exc)) from exc
    return Response(audio, media_type="audio/wav", headers={"Cache-Control": "public, max-age=604800"})


@router.post("/transcribe")
async def transcribe(request: Request, audio: UploadFile = File(...), lang: str = Form(...)):
    """Transcribe a short recording from the browser (webm/ogg/mp4/wav).
    Approximate practice aid; the audio is not stored."""
    _lang(lang)
    stt_limiter.check(client_ip(request), "recordings")
    data = await audio.read(voice_service.MAX_AUDIO_BYTES + 1)
    if len(data) > voice_service.MAX_AUDIO_BYTES:
        raise AppError(413, "AUDIO_TOO_LARGE", "Recording is too long. Keep it under 10 seconds.")
    if not data:
        raise bad_request("EMPTY_AUDIO", "No audio received")
    try:
        text = await run_in_threadpool(_transcribe, data, lang)
    except voice_service.VoiceUnavailable as exc:
        raise AppError(503, "STT_UNAVAILABLE", str(exc)) from exc
    except AppError:
        raise  # busy / rate limited
    except Exception as exc:  # undecodable audio etc.
        raise bad_request("BAD_AUDIO", "Couldn't read that recording. Please try again.") from exc
    return {"transcript": text}


@router.post("/pronunciation", response_model=PronunciationOut)
def pronunciation(body: PronunciationRequest):
    """Compare a transcript with the expected text. Approximate, no rewards."""
    return voice_service.check_pronunciation(body.expected, body.transcript)
