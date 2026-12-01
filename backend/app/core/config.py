"""Application settings, read from environment variables (see .env.example)."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

SERVER_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=SERVER_DIR / ".env", env_prefix="LINGOLEAP_", extra="ignore")

    database_url: str = f"sqlite:///{SERVER_DIR / 'lingoleap.db'}"
    # Comma-separated list of allowed frontend origins.
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    # Run migrations + idempotent seed on startup so the app works immediately.
    auto_migrate: bool = True
    log_level: str = "INFO"
    # faster-whisper model size for server speech recognition ("" disables it).
    whisper_model: str = "base"

    # --- Protection for a public deployment (0 disables a rate limit) ---
    # Requests per minute per client IP, whole API.
    rate_limit_per_minute: int = 300
    # Per client IP per minute: speech transcriptions, and newly generated (uncached) speech audio.
    stt_per_minute: int = 20
    tts_per_minute: int = 60
    # Heavy jobs allowed at the same time; extra requests wait, then get 503.
    stt_concurrency: int = 1
    tts_concurrency: int = 2
    voice_queue_wait_seconds: float = 15
    # Largest request body: JSON requests, and audio uploads.
    max_body_kb: int = 64
    max_upload_kb: int = 3 * 1024 + 64
    # Disk space for cached speech audio; the least recently used files are deleted beyond it.
    tts_cache_max_mb: int = 200

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
