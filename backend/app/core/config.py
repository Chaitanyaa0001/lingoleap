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

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
