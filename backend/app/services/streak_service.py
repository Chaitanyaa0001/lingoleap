"""Streaks, computed on the learner's local calendar."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.core import clock
from app.models import DailyActivity, User


def day_row(db: Session, user_id: int, date: str) -> DailyActivity:
    row = db.get(DailyActivity, (user_id, date))
    if not row:
        row = DailyActivity(user_id=user_id, date=date, xp=0, lessons=0, perfect=0, best_combo=0, frozen=False)
        db.add(row)
        db.flush()
    return row


def apply_missed_days(db: Session, user: User, today: str) -> None:
    """Missed days are covered by streak freezes if there are enough of them,
    otherwise the streak resets. Idempotent for a given `today`."""
    if not user.last_active_date or user.streak <= 0:
        return
    gap = clock.days_between(user.last_active_date, today)
    if gap <= 1:
        return
    missed = gap - 1
    if missed <= user.streak_freezes:
        for i in range(missed):
            day_row(db, user.id, clock.add_days(user.last_active_date, i + 1)).frozen = True
        user.streak_freezes -= missed
        user.last_active_date = clock.add_days(today, -1)
    else:
        user.streak = 0


def register_lesson_day(user: User, today: str) -> bool:
    """Called on lesson completion. Returns True if this extended the streak
    (first lesson of the local day). A second lesson the same day is a no-op."""
    if user.last_active_date == today:
        return False
    continues = (
        user.last_active_date is not None
        and clock.days_between(user.last_active_date, today) == 1
        and user.streak > 0
    )
    user.streak = user.streak + 1 if continues else 1
    user.longest_streak = max(user.longest_streak, user.streak)
    user.last_active_date = today
    return True
