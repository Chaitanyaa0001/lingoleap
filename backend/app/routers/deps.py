from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models import User
from app.services import user_service

DB = Annotated[Session, Depends(get_db)]


def current_learner(db: DB) -> User:
    return user_service.get_demo_learner(db)


Learner = Annotated[User, Depends(current_learner)]


def state(db: Session, user: User) -> dict:
    """Commit, then return the fresh state snapshot."""
    db.flush()
    snapshot = user_service.build_state(db, user)
    db.commit()
    return snapshot
