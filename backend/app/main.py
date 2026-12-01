"""LingoLeap API.

No authentication in this MVP: every request acts as the built-in demo
learner. Swagger docs at /docs.
"""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.exceptions import install_handlers
from app.core.limits import BodySizeLimitMiddleware, RateLimitMiddleware
from app.routers import courses, gamification, health, lessons, progress, users, voice

SERVER_DIR = Path(__file__).resolve().parents[1]


def migrate_and_seed(database_url: str | None = None) -> None:
    from alembic import command
    from alembic.config import Config

    from app.database import database
    from app.database.seed import run_seed

    cfg = Config(str(SERVER_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(SERVER_DIR / "alembic"))
    cfg.set_main_option("sqlalchemy.url", database_url or get_settings().database_url)
    cfg.attributes["configure_logger"] = False
    command.upgrade(cfg, "head")
    with database.SessionLocal() as db:
        run_seed(db)
        db.commit()


@asynccontextmanager
async def lifespan(_: FastAPI):
    if get_settings().auto_migrate:
        migrate_and_seed()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(level=settings.log_level)
    app = FastAPI(
        title="LingoLeap API",
        version="1.0.0",
        description="Backend for the LingoLeap language-learning app. Demo mode: no authentication, single demo learner.",
        lifespan=lifespan,
    )
    # Starlette wraps middleware in reverse order: CORS (added last) is outermost,
    # so even 413/429 responses carry CORS headers and the browser can read them.
    app.add_middleware(
        BodySizeLimitMiddleware,
        default_bytes=settings.max_body_kb * 1024,
        upload_bytes=settings.max_upload_kb * 1024,
        upload_paths=("/voice/transcribe",),
    )
    app.add_middleware(RateLimitMiddleware, per_minute=settings.rate_limit_per_minute)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["Content-Type"],
        expose_headers=["Content-Length", "Retry-After"],
    )
    install_handlers(app)
    for r in (health.router, courses.router, users.router, progress.router, lessons.router, gamification.router, voice.router):
        app.include_router(r)
    return app


app = create_app()
