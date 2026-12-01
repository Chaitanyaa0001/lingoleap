from fastapi import APIRouter
from sqlalchemy import text

from app.routers.deps import DB
from app.schemas.common import Health

router = APIRouter(tags=["health"])


@router.get("/health", response_model=Health)
def health(db: DB):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "ok", "version": "1.0.0"}
