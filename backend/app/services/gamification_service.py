"""Quests, chests, shop, achievements and periodic upkeep."""

from __future__ import annotations

from sqlalchemy import case, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core import clock
from app.core.constants import (
    ACHIEVEMENTS,
    BOOST_DURATION_MS,
    DAILY_QUESTS,
    MAX_HEARTS,
    MAX_STREAK_FREEZES,
    SHOP_ITEMS,
)
from app.core.exceptions import AppError, bad_request, conflict, forbidden
from app.models import ChestClaim, Enrollment, LessonAttempt, Purchase, QuestClaim, User, UserAchievement
from app.services import course_service, hearts_service, leaderboard_service, progress_service, streak_service


def today_key(user: User, now_ms: int | None = None) -> str:
    return clock.key(clock.local_today(user.timezone, now_ms))


def refresh(db: Session, user: User) -> None:
    """Time-based upkeep, run at the start of every request for the learner:
    heart regeneration, streak freezes/breaks and the weekly league rollover."""
    now = clock.now_ms()
    hearts_service.regenerate(user, now)
    streak_service.apply_missed_days(db, user, today_key(user, now))
    leaderboard_service.rollover_week(db, user, now)


# --------------------------------------------------------------------------
# Quests
# --------------------------------------------------------------------------


def quest_goal(q: dict, user: User) -> int:
    return user.settings.daily_goal if q["goal"] == "dailyGoal" else q["goal"]


def quests_for(db: Session, user: User) -> list[dict]:
    today = today_key(user)
    day = db.get(streak_service.DailyActivity, (user.id, today))
    values = {
        "xp": day.xp if day else 0,
        "lessons": day.lessons if day else 0,
        "combo": day.best_combo if day else 0,
        "perfect": day.perfect if day else 0,
    }
    claimed = set(db.scalars(select(QuestClaim.quest_id).where(QuestClaim.user_id == user.id, QuestClaim.date == today)))
    out = []
    for q in DAILY_QUESTS:
        goal = quest_goal(q, user)
        progress = min(values[q["metric"]], goal)
        out.append({
            "id": q["id"], "title": q["title"].replace("{goal}", str(goal)), "metric": q["metric"], "icon": q["icon"],
            "goal": goal, "progress": progress, "reward": q["reward"], "complete": progress >= goal, "claimed": q["id"] in claimed,
        })
    return out


def claim_quest(db: Session, user: User, quest_id: str) -> int:
    quest = next((q for q in quests_for(db, user) if q["id"] == quest_id), None)
    if not quest:
        raise AppError(404, "NOT_FOUND", f"Quest '{quest_id}' not found")
    if quest["claimed"]:
        raise conflict("ALREADY_CLAIMED", "You already claimed this quest today")
    if not quest["complete"]:
        raise conflict("QUEST_INCOMPLETE", "Finish the quest before claiming it")
    try:
        with db.begin_nested():
            db.add(QuestClaim(user_id=user.id, quest_id=quest_id, date=today_key(user), reward=quest["reward"], claimed_at=clock.now_ms()))
    except IntegrityError as exc:
        raise conflict("ALREADY_CLAIMED", "You already claimed this quest today") from exc
    user.gems += quest["reward"]
    return quest["reward"]


# --------------------------------------------------------------------------
# Chests
# --------------------------------------------------------------------------


def chest_gems(node_id: str) -> int:
    # Same deterministic 20–30 gem formula as the original frontend.
    return 20 + (len(node_id) % 3) * 5


def claim_chest(db: Session, user: User, node_id: str) -> int:
    node = course_service.get_node(db, node_id)
    if node.kind != "chest":
        raise bad_request("NOT_A_CHEST", "This node is not a chest")
    course = course_service.get_course(db, node.unit.course_id)
    if not db.get(Enrollment, (user.id, course.id)):
        raise forbidden("NOT_ENROLLED", "Enroll in this course first")
    progress = progress_service.load_progress(db, user.id, course)
    status = progress_service.path_status(course, progress)[node_id]
    if status == "locked":
        raise forbidden("NODE_LOCKED", "Complete all levels above to unlock this chest")
    if status == "completed":
        raise conflict("ALREADY_CLAIMED", "This chest is already open")
    gems = chest_gems(node_id)
    try:
        with db.begin_nested():
            db.add(ChestClaim(user_id=user.id, node_id=node_id, gems=gems, claimed_at=clock.now_ms()))
    except IntegrityError as exc:
        raise conflict("ALREADY_CLAIMED", "This chest is already open") from exc
    user.gems += gems
    return gems


# --------------------------------------------------------------------------
# Shop
# --------------------------------------------------------------------------


def purchase(db: Session, user: User, item: str, request_id: str | None) -> bool:
    """Returns False when `request_id` was already processed (idempotent retry)."""
    if request_id and db.scalar(select(Purchase.id).where(Purchase.user_id == user.id, Purchase.request_id == request_id)):
        return False
    if item not in SHOP_ITEMS:
        raise bad_request("UNKNOWN_ITEM", f"Unknown item '{item}'")
    price = SHOP_ITEMS[item]["price"]
    now = clock.now_ms()

    if item == "refill" and user.hearts >= MAX_HEARTS:
        raise conflict("HEARTS_FULL", "Your hearts are already full.")
    if item == "freeze" and user.streak_freezes >= MAX_STREAK_FREEZES:
        raise conflict("MAX_FREEZES", f"You can only equip {MAX_STREAK_FREEZES} Streak Freezes.")
    if item == "boost" and user.boost_until and user.boost_until > now:
        raise conflict("BOOST_ACTIVE", "Your XP Boost is already active.")

    # Conditional debit: can't go negative even if two requests race.
    debit = db.execute(update(User).where(User.id == user.id, User.gems >= price).values(gems=User.gems - price))
    if debit.rowcount == 0:
        raise conflict("INSUFFICIENT_GEMS", "You don't have enough gems.")
    db.refresh(user, ["gems"])

    if item == "refill":
        hearts_service.refill(user, now)
    elif item == "freeze":
        user.streak_freezes += 1
    else:
        user.boost_until = now + BOOST_DURATION_MS
    try:
        with db.begin_nested():
            db.add(Purchase(user_id=user.id, item=item, price=price, request_id=request_id, created_at=now))
    except IntegrityError as exc:
        raise conflict("DUPLICATE_REQUEST", "This purchase was already processed") from exc
    return True


# --------------------------------------------------------------------------
# Stats + achievements
# --------------------------------------------------------------------------


def lesson_stats(db: Session, user_id: int) -> dict:
    row = db.execute(
        select(
            func.count(LessonAttempt.id),
            func.coalesce(func.sum(case((LessonAttempt.mistakes == 0, 1), else_=0)), 0),
        ).where(LessonAttempt.user_id == user_id, LessonAttempt.status == "completed")
    ).one()
    return {"lessons": int(row[0]), "perfect": int(row[1])}


def metric_values(db: Session, user: User) -> dict[str, int]:
    stats = lesson_stats(db, user.id)
    words = 0
    units = 0
    for e in user.enrollments:
        course = course_service.get_course(db, e.course_id)
        p = progress_service.load_progress(db, user.id, course)
        words = max(words, progress_service.words_learned(course, p))
        units += sum(1 for u in course.units if progress_service.unit_complete(u, p))
    return {
        "streak": user.longest_streak,
        "xp": user.xp_total,
        "words": words,
        "perfect": stats["perfect"],
        "units": units,
        "lessons": stats["lessons"],
    }


def sync_achievements(db: Session, user: User) -> list[dict]:
    """Persist newly reached tiers; returns the ones unlocked by this call."""
    values = metric_values(db, user)
    have = {(a.achievement_id, a.tier) for a in db.scalars(select(UserAchievement).where(UserAchievement.user_id == user.id))}
    unlocked = []
    now = clock.now_ms()
    for a in ACHIEVEMENTS:
        for tier, goal in enumerate(a["tiers"], 1):
            if values[a["metric"]] >= goal and (a["id"], tier) not in have:
                db.add(UserAchievement(user_id=user.id, achievement_id=a["id"], tier=tier, unlocked_at=now))
                unlocked.append({"id": a["id"], "title": a["title"], "tier": tier, "icon": a["icon"]})
    db.flush()
    return unlocked


def achievements_for(db: Session, user: User) -> list[dict]:
    values = metric_values(db, user)
    unlocked = {}
    for ua in db.scalars(select(UserAchievement).where(UserAchievement.user_id == user.id)):
        unlocked[ua.achievement_id] = max(unlocked.get(ua.achievement_id, 0), ua.tier)
    out = []
    for a in ACHIEVEMENTS:
        value = values[a["metric"]]
        level = unlocked.get(a["id"], 0)
        goal = a["tiers"][min(level, len(a["tiers"]) - 1)]
        out.append({
            "id": a["id"], "title": a["title"], "metric": a["metric"], "icon": a["icon"], "color": a["color"],
            "tiers": a["tiers"], "level": level, "value": value, "goal": goal,
            "description": a["description"].replace("{goal}", str(goal)),
            "maxed": level >= len(a["tiers"]),
        })
    return out
