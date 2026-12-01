"""Weekly league.

The learner competes against 29 *simulated* demo accounts (users with
demo_role='rival', exposed as `isDemo: true`). Their XP is persisted in
daily_activity like a real learner's: each day of the week, a deterministic
amount is recorded the first time that day is needed. Ranking is then a
plain SQL sum over everyone's activity, the same as it would be with real
users.
"""

from __future__ import annotations

import hashlib

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core import clock
from app.core.constants import DEMOTION_SPOTS, LEAGUE_IDS, LEAGUES, PROMOTION_SPOTS
from app.models import DailyActivity, User


def _week_bounds(user: User, now_ms: int) -> tuple[str, str]:
    today = clock.local_today(user.timezone, now_ms)
    return clock.key(clock.week_start(today)), clock.key(today)


def _bot_xp(bot: User, date: str) -> int:
    weight = 0.5 + int(hashlib.sha256(f"{bot.id}:{date}".encode()).hexdigest()[:4], 16) / 65535  # 0.5–1.5
    return int(round(bot.demo_week_xp / 7 * weight / 5) * 5)


def ensure_rival_activity(db: Session, start: str, end: str) -> None:
    rivals = list(db.scalars(select(User).where(User.demo_role == "rival")))
    if not rivals:
        return
    existing = {
        (r.user_id, r.date)
        for r in db.scalars(select(DailyActivity).where(DailyActivity.user_id.in_([b.id for b in rivals]), DailyActivity.date.between(start, end)))
    }
    day = start
    while day <= end:
        for bot in rivals:
            if (bot.id, day) not in existing:
                xp = _bot_xp(bot, day)
                db.add(DailyActivity(user_id=bot.id, date=day, xp=xp, lessons=xp // 10, perfect=0, best_combo=0, frozen=False))
        day = clock.add_days(day, 1)
    db.flush()


def standings(db: Session, user: User, start: str, end: str) -> list[dict]:
    ensure_rival_activity(db, start, end)
    members = list(db.scalars(select(User).where((User.demo_role == "rival") | (User.id == user.id))))
    totals = dict(
        db.execute(
            select(DailyActivity.user_id, func.sum(DailyActivity.xp))
            .where(DailyActivity.user_id.in_([m.id for m in members]), DailyActivity.date.between(start, end))
            .group_by(DailyActivity.user_id)
        ).all()
    )
    rows = [
        {
            "id": m.id, "name": m.name, "xp": int(totals.get(m.id, 0) or 0), "avatarColor": m.avatar_color,
            "avatarEmoji": m.avatar_emoji, "status": m.status_emoji, "isMe": m.id == user.id, "isDemo": m.demo_role is not None,
        }
        for m in members
    ]
    # Ties: the learner ranks above simulated accounts.
    rows.sort(key=lambda r: (-r["xp"], not r["isMe"], r["id"]))
    for i, r in enumerate(rows, 1):
        r["rank"] = i
    return rows


def zone(rank: int, total: int) -> str:
    if rank <= PROMOTION_SPOTS:
        return "promotion"
    if rank > total - DEMOTION_SPOTS:
        return "demotion"
    return "safe"


def leaderboard(db: Session, user: User) -> dict:
    now = clock.now_ms()
    start, end = _week_bounds(user, now)
    rows = standings(db, user, start, end)
    me = next(r for r in rows if r["isMe"])
    league = next(lg for lg in LEAGUES if lg["id"] == user.league_id)
    today = clock.local_today(user.timezone, now)
    return {
        "league": league,
        "leagues": LEAGUES,
        "leagueIndex": LEAGUE_IDS.index(user.league_id),
        "weekStart": start,
        "daysLeft": 7 - today.weekday(),
        "promotionSpots": PROMOTION_SPOTS,
        "demotionSpots": DEMOTION_SPOTS,
        "rank": me["rank"],
        "zone": zone(me["rank"], len(rows)),
        "users": rows,
        "simulated": True,
    }


def summary(db: Session, user: User) -> dict:
    board = leaderboard(db, user)
    return {k: board[k] for k in ("league", "rank", "zone", "daysLeft", "promotionSpots", "demotionSpots")} | {"total": len(board["users"])}


def rollover_week(db: Session, user: User, now_ms: int) -> None:
    """When a new week starts, settle last week: promote/demote and count
    top-3 finishes. Idempotent: guarded by league_week_start."""
    start, _ = _week_bounds(user, now_ms)
    if user.league_week_start == start:
        return
    previous = user.league_week_start
    user.league_week_start = start
    if not previous or previous > start:
        return
    prev_end = clock.add_days(previous, 6)
    rows = standings(db, user, previous, prev_end)
    me = next(r for r in rows if r["isMe"])
    if me["xp"] == 0:
        return  # inactive weeks don't move you
    idx = LEAGUE_IDS.index(user.league_id)
    z = zone(me["rank"], len(rows))
    if z == "promotion" and idx < len(LEAGUE_IDS) - 1:
        user.league_id = LEAGUE_IDS[idx + 1]
    elif z == "demotion" and idx > 0:
        user.league_id = LEAGUE_IDS[idx - 1]
    if me["rank"] <= 3:
        user.top3_finishes += 1
