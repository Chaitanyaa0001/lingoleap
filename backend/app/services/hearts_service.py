"""Hearts: max 5, -1 per penalized mistake, +1 every 4 hours.

`hearts_updated_at` is the regeneration anchor: the time from which the next
heart is counted. Regeneration depends only on elapsed time.
"""

from __future__ import annotations

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.core.constants import HEART_REGEN_MS, MAX_HEARTS
from app.models import User


def regenerate(user: User, now_ms: int) -> None:
    if user.hearts >= MAX_HEARTS:
        return
    gained = (now_ms - user.hearts_updated_at) // HEART_REGEN_MS
    if gained <= 0:
        return
    user.hearts = min(MAX_HEARTS, user.hearts + gained)
    user.hearts_updated_at = now_ms if user.hearts == MAX_HEARTS else user.hearts_updated_at + gained * HEART_REGEN_MS


def next_heart_at(user: User) -> int | None:
    return None if user.hearts >= MAX_HEARTS else user.hearts_updated_at + HEART_REGEN_MS


def lose_heart(db: Session, user: User, now_ms: int) -> bool:
    """Conditional decrement: never goes below zero, even under concurrency."""
    was_full = user.hearts >= MAX_HEARTS
    result = db.execute(update(User).where(User.id == user.id, User.hearts > 0).values(hearts=User.hearts - 1))
    if result.rowcount == 0:
        return False
    db.refresh(user, ["hearts"])
    if was_full:
        user.hearts_updated_at = now_ms  # regeneration starts now
    return True


def gain_heart(user: User, now_ms: int) -> bool:
    if user.hearts >= MAX_HEARTS:
        return False
    user.hearts += 1
    if user.hearts == MAX_HEARTS:
        user.hearts_updated_at = now_ms
    return True


def refill(user: User, now_ms: int) -> None:
    user.hearts = MAX_HEARTS
    user.hearts_updated_at = now_ms
