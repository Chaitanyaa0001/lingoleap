"""The learner: lookup, full state snapshot, profile/settings/courses."""

from __future__ import annotations

import re

from sqlalchemy import delete, desc, func, select
from sqlalchemy.orm import Session

from app.core import clock
from app.core.constants import MAX_HEARTS, MAX_STREAK_FREEZES, SHOP_ITEMS, STATUS_EMOJIS
from app.core.exceptions import AppError, bad_request, conflict, not_found
from app.database import seed
from app.models import Course, DailyActivity, Enrollment, Follow, Mistake, User
from app.services import course_service, gamification_service, hearts_service, leaderboard_service, progress_service


def get_demo_learner(db: Session) -> User:
    """No authentication in this MVP: every request acts as the demo learner."""
    user = db.scalar(select(User).where(User.is_demo_learner.is_(True)).order_by(User.id))
    if not user:
        raise AppError(503, "NOT_SEEDED", "Demo learner missing. Run the seed script.")
    gamification_service.refresh(db, user)
    return user


# --------------------------------------------------------------------------
# State snapshot (shape of the frontend's AppState)
# --------------------------------------------------------------------------


def build_state(db: Session, user: User) -> dict:
    now = clock.now_ms()
    today = gamification_service.today_key(user, now)
    week_start = clock.key(clock.week_start(clock.parse(today)))
    since = clock.add_days(today, -13)

    days = {
        d.date: d
        for d in db.scalars(select(DailyActivity).where(DailyActivity.user_id == user.id, DailyActivity.date >= min(since, week_start)))
    }
    month_lessons = db.scalar(
        select(func.coalesce(func.sum(DailyActivity.lessons), 0)).where(
            DailyActivity.user_id == user.id, DailyActivity.date.like(f"{today[:7]}-%")
        )
    )

    progress = {}
    for e in user.enrollments:
        course = course_service.get_course(db, e.course_id)
        p = progress_service.load_progress(db, user.id, course)
        progress[course.id] = {
            "levels": p.levels,
            "claimedChests": sorted(p.claimed),
            "status": progress_service.path_status(course, p),
            "wordsLearned": progress_service.words_learned(course, p),
            "unitsCompleted": sum(1 for u in course.units if progress_service.unit_complete(u, p)),
        }

    stats = gamification_service.lesson_stats(db, user.id)
    today_row = days.get(today)
    quests = gamification_service.quests_for(db, user)

    following = list(db.scalars(select(User).join(Follow, Follow.followee_id == User.id).where(Follow.follower_id == user.id)))
    followers = db.scalar(select(func.count()).select_from(Follow).where(Follow.followee_id == user.id))
    mistakes = db.scalars(select(Mistake).where(Mistake.user_id == user.id).order_by(desc(Mistake.id)).limit(30))
    s = user.settings

    return {
        "user": {"id": user.id, "isDemoLearner": user.is_demo_learner},
        "profile": {
            "name": user.name, "username": user.username, "email": user.email or "", "joinedAt": user.joined_at,
            "avatarColor": user.avatar_color, "status": user.status_emoji, "timezone": user.timezone,
        },
        "settings": {
            "theme": s.theme, "sound": s.sound, "animations": s.animations, "motivational": s.motivational,
            "listening": s.listening, "speaking": s.speaking, "dailyGoal": s.daily_goal,
        },
        "activeCourse": user.active_course_id,
        "courses": [e.course_id for e in user.enrollments],
        "progress": progress,
        "xp": user.xp_total,
        "weeklyXp": sum(d.xp for k, d in days.items() if week_start <= k <= today),
        "xpByDay": {k: d.xp for k, d in days.items() if k >= since},
        "gems": user.gems,
        "hearts": user.hearts,
        "maxHearts": MAX_HEARTS,
        "nextHeartAt": hearts_service.next_heart_at(user),
        "streak": user.streak,
        "longestStreak": user.longest_streak,
        "lastActive": user.last_active_date,
        "practicedToday": user.last_active_date == today,
        "today": today,
        "activeDays": sorted(k for k, d in days.items() if d.lessons > 0),
        "frozenDays": sorted(k for k, d in days.items() if d.frozen),
        "streakFreezes": user.streak_freezes,
        "maxStreakFreezes": MAX_STREAK_FREEZES,
        "boostUntil": user.boost_until if user.boost_until and user.boost_until > now else None,
        "daily": {
            "date": today,
            "xp": today_row.xp if today_row else 0,
            "lessons": today_row.lessons if today_row else 0,
            "perfect": today_row.perfect if today_row else 0,
            "bestCombo": today_row.best_combo if today_row else 0,
            "claimed": [q["id"] for q in quests if q["claimed"]],
        },
        "monthLessons": int(month_lessons or 0),
        "stats": {"lessons": stats["lessons"], "perfect": stats["perfect"], "top3": user.top3_finishes},
        "quests": quests,
        "league": leaderboard_service.summary(db, user),
        "social": {
            "following": [
                {"id": f.id, "name": f.name, "xp": f.xp_total, "avatarColor": f.avatar_color, "isDemo": f.demo_role is not None}
                for f in following
            ],
            "followers": int(followers or 0),
        },
        "shop": [{"id": k, "title": v["title"], "price": v["price"]} for k, v in SHOP_ITEMS.items()],
        "mistakes": [{"courseId": m.course_id, "prompt": m.prompt, "solution": m.solution} for m in mistakes],
        "serverTime": now,
    }


# --------------------------------------------------------------------------
# Updates
# --------------------------------------------------------------------------

USERNAME_RE = re.compile(r"^[a-z0-9._]{3,20}$", re.I)
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def update_profile(db: Session, user: User, patch: dict) -> None:
    if "name" in patch:
        name = patch["name"].strip()
        if not 1 <= len(name) <= 30:
            raise bad_request("INVALID_NAME", "Name must be 1–30 characters")
        user.name = name
    if "username" in patch:
        username = patch["username"].strip()
        if not USERNAME_RE.match(username):
            raise bad_request("INVALID_USERNAME", "3–20 letters, numbers, dots or underscores")
        taken = db.scalar(select(User.id).where(func.lower(User.username) == username.lower(), User.id != user.id))
        if taken:
            raise conflict("USERNAME_TAKEN", "That username is taken")
        user.username = username
    if "email" in patch:
        email = (patch["email"] or "").strip()
        if email and not EMAIL_RE.match(email):
            raise bad_request("INVALID_EMAIL", "Enter a valid email address")
        if email and db.scalar(select(User.id).where(func.lower(User.email) == email.lower(), User.id != user.id)):
            raise conflict("EMAIL_TAKEN", "That email is already used")
        user.email = email or None
    if "avatar_color" in patch:
        user.avatar_color = patch["avatar_color"]
    if "status" in patch:
        status = patch["status"]
        if status is not None and status not in STATUS_EMOJIS:
            raise bad_request("INVALID_STATUS", "Unknown status emoji")
        user.status_emoji = status
    if "timezone" in patch:
        if not clock.is_valid_timezone(patch["timezone"]):
            raise bad_request("INVALID_TIMEZONE", "Unknown timezone")
        user.timezone = patch["timezone"]
        gamification_service.refresh(db, user)


def update_settings(user: User, patch: dict) -> None:
    for key, value in patch.items():
        setattr(user.settings, key, value)


def enroll(db: Session, user: User, course_id: str) -> None:
    """Enroll if needed and make it the active course."""
    if not db.get(Course, course_id):
        raise not_found(f"Course '{course_id}'")
    if not db.get(Enrollment, (user.id, course_id)):
        db.add(Enrollment(user_id=user.id, course_id=course_id, enrolled_at=clock.now_ms()))
    user.active_course_id = course_id
    db.flush()
    db.refresh(user, ["enrollments"])


def unenroll(db: Session, user: User, course_id: str) -> None:
    enrollment = db.get(Enrollment, (user.id, course_id))
    if not enrollment:
        raise not_found(f"Enrollment in '{course_id}'")
    if len(user.enrollments) <= 1:
        raise conflict("LAST_COURSE", "You need at least one course")
    db.execute(delete(Enrollment).where(Enrollment.user_id == user.id, Enrollment.course_id == course_id))
    db.flush()
    db.refresh(user, ["enrollments"])
    if user.active_course_id == course_id:
        user.active_course_id = user.enrollments[0].course_id  # progress is kept if they re-enroll


def reset(db: Session, user: User, mode: str) -> None:
    now = clock.now_ms()
    if mode == "demo":
        seed.apply_demo_progress(db, user, now)
    else:
        seed.reset_learner(db, user, now)
        user.joined_at = now
    db.refresh(user, ["enrollments"])
    # Record achievements the starting stats already earn, so they aren't
    # announced as "new" after the next lesson.
    gamification_service.sync_achievements(db, user)
