"""Idempotent seed.

* Course content (from seed_data/courses.json, exported verbatim from the
  original frontend TypeScript files) is upserted by stable id. Re-running
  updates text but never duplicates rows.
* The demo learner, simulated rivals and friends are created only if they
  don't exist yet, so existing learner progress is never reset.

Run with:  python -m app.database.seed
"""

from __future__ import annotations

import json
import logging
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core import clock
from app.core.constants import DEFAULT_COURSE, DEMO_FRIENDS, DEMO_LEARNER_USERNAME, DEMO_RIVALS, MAX_HEARTS, STARTING_GEMS
from app.models import (
    ChestClaim,
    Course,
    CourseSound,
    DailyActivity,
    Enrollment,
    Follow,
    GuideTip,
    LessonAttempt,
    Mistake,
    NodeProgress,
    PathNode,
    Purchase,
    QuestClaim,
    Sentence,
    SentenceAlternative,
    Unit,
    User,
    UserAchievement,
    UserSettings,
    Vocab,
)

log = logging.getLogger("lingoleap.seed")
SEED_FILE = Path(__file__).parent / "seed_data" / "courses.json"


def load_course_json() -> list[dict]:
    return json.loads(SEED_FILE.read_text(encoding="utf-8"))


# --------------------------------------------------------------------------
# Content
# --------------------------------------------------------------------------


def retire_courses(db: Session, keep: set[str]) -> None:
    """Remove courses that are no longer in the seed file, with their content
    and the learner rows that point at it (children first, no orphans).
    Learners on a removed course are moved to the default course. Account-wide
    progress (XP, streak, gems, daily activity, achievements) is kept."""
    retired = [cid for cid in db.scalars(select(Course.id)) if cid not in keep]
    if not retired:
        return
    log.info("Retiring courses no longer in the seed file: %s", retired)
    units = select(Unit.id).where(Unit.course_id.in_(retired))
    nodes = select(PathNode.id).where(PathNode.unit_id.in_(units))
    sentences = select(Sentence.id).where(Sentence.unit_id.in_(units))
    now = clock.now_ms()

    affected = set(db.scalars(select(User.id).where(User.active_course_id.in_(retired))))
    affected |= set(db.scalars(select(Enrollment.user_id).where(Enrollment.course_id.in_(retired))))
    for user_id in affected:
        if DEFAULT_COURSE in keep and not db.get(Enrollment, (user_id, DEFAULT_COURSE)):
            db.add(Enrollment(user_id=user_id, course_id=DEFAULT_COURSE, enrolled_at=now))
        user = db.get(User, user_id)
        if user and user.active_course_id in retired:
            user.active_course_id = DEFAULT_COURSE if DEFAULT_COURSE in keep else None
    db.flush()

    db.execute(delete(LessonAttempt).where(LessonAttempt.course_id.in_(retired) | LessonAttempt.node_id.in_(nodes)))
    db.execute(delete(Mistake).where(Mistake.course_id.in_(retired)))
    db.execute(delete(NodeProgress).where(NodeProgress.node_id.in_(nodes)))
    db.execute(delete(ChestClaim).where(ChestClaim.node_id.in_(nodes)))
    db.execute(delete(Enrollment).where(Enrollment.course_id.in_(retired)))
    db.execute(delete(SentenceAlternative).where(SentenceAlternative.sentence_id.in_(sentences)))
    for model in (Sentence, Vocab, GuideTip, PathNode):
        db.execute(delete(model).where(model.unit_id.in_(units)))
    db.execute(delete(Unit).where(Unit.course_id.in_(retired)))
    db.execute(delete(CourseSound).where(CourseSound.course_id.in_(retired)))
    db.execute(delete(Course).where(Course.id.in_(retired)))
    db.flush()
    db.expire_all()


def seed_content(db: Session) -> None:
    courses = load_course_json()
    retire_courses(db, {c["id"] for c in courses})
    for ci, c in enumerate(courses):
        db.merge(Course(id=c["id"], language=c["language"], tts_lang=c["ttsLang"], learners=c["learners"], position=ci))
        for si, s in enumerate(c["sounds"]):
            db.merge(CourseSound(id=f"{c['id']}-snd{si + 1}", course_id=c["id"], position=si, symbol=s["symbol"], example=s["example"], english=s["english"]))
        for ui, u in enumerate(c["units"]):
            db.merge(
                Unit(
                    id=u["id"], course_id=c["id"], section=u["section"], number=u["number"], position=ui,
                    title=u["title"], description=u["description"], color=u["color"],
                )
            )
            for ni, n in enumerate(u["nodes"]):
                db.merge(PathNode(id=n["id"], unit_id=u["id"], position=ni, kind=n["kind"], title=n["title"], levels=n["levels"]))
            for vi, v in enumerate(u["vocab"]):
                db.merge(Vocab(id=f"{u['id']}-v{vi + 1}", unit_id=u["id"], position=vi, target=v["target"], english=v["english"], emoji=v["emoji"]))
            for si, s in enumerate(u["sentences"]):
                sid = f"{u['id']}-s{si + 1}"
                db.merge(Sentence(id=sid, unit_id=u["id"], position=si, target=s["target"], english=s["english"]))
                for lang, key in (("english", "altEnglish"), ("target", "altTarget")):
                    for ai, text in enumerate(s.get(key, [])):
                        db.merge(SentenceAlternative(id=f"{sid}-{lang[0]}{ai + 1}", sentence_id=sid, lang=lang, position=ai, text=text))
            for ti, t in enumerate(u["tips"]):
                db.merge(GuideTip(id=f"{u['id']}-t{ti + 1}", unit_id=u["id"], position=ti, title=t["title"], body=t["body"]))
    db.flush()


# --------------------------------------------------------------------------
# Demo learner
# --------------------------------------------------------------------------


def clear_learner_data(db: Session, user_id: int) -> None:
    for model in (NodeProgress, ChestClaim, DailyActivity, QuestClaim, Mistake, Purchase, UserAchievement):
        db.execute(delete(model).where(model.user_id == user_id))
    db.execute(delete(LessonAttempt).where(LessonAttempt.user_id == user_id))
    db.flush()


def reset_learner(db: Session, user: User, now_ms: int) -> None:
    """Fresh learner: keeps profile + settings, wipes all progress."""
    clear_learner_data(db, user.id)
    user.xp_total = 0
    user.gems = STARTING_GEMS
    user.hearts = MAX_HEARTS
    user.hearts_updated_at = now_ms
    user.streak = 0
    user.longest_streak = 0
    user.last_active_date = None
    user.streak_freezes = 0
    user.boost_until = None
    user.top3_finishes = 0
    user.league_id = "silver"
    user.league_week_start = clock.key(clock.week_start(clock.local_today(user.timezone, now_ms)))
    db.execute(delete(Enrollment).where(Enrollment.user_id == user.id))
    db.add(Enrollment(user_id=user.id, course_id=DEFAULT_COURSE, enrolled_at=now_ms))
    user.active_course_id = DEFAULT_COURSE
    db.flush()


def apply_demo_progress(db: Session, user: User, now_ms: int) -> None:
    """The demo learner from the original frontend (store.ts demoState)."""
    reset_learner(db, user, now_ms)
    today = clock.key(clock.local_today(user.timezone, now_ms))
    user.xp_total = 728
    user.gems = 672
    user.hearts = 4
    user.hearts_updated_at = now_ms
    user.streak = 1
    user.longest_streak = 3
    user.last_active_date = clock.add_days(today, -1)
    user.streak_freezes = 1
    for node_id, levels in (("de-u1-n1", 3), ("de-u1-n2", 1), ("de-u1-n3", 1)):
        db.add(NodeProgress(user_id=user.id, node_id=node_id, levels_completed=levels, updated_at=now_ms))

    # Recent activity → XP chart, streak calendar and weekly XP.
    for offset, xp, lessons, perfect in ((-6, 20, 2, 1), (-5, 25, 2, 1), (-4, 15, 1, 0), (-1, 30, 3, 1)):
        db.add(DailyActivity(user_id=user.id, date=clock.add_days(today, offset), xp=xp, lessons=lessons, perfect=perfect, best_combo=4))

    # Completed lesson history (9 lessons, 3 perfect), matching the counters above.
    history = [("de-u1-n1", 0), ("de-u1-n1", 1), ("de-u1-n1", 0), ("de-u1-n2", 2), ("de-u1-n3", 1),
               (None, 0), (None, 2), (None, 1), (None, 3)]
    for i, (node_id, mistakes) in enumerate(history):
        db.add(
            LessonAttempt(
                id=f"seed-{user.id}-{i}", user_id=user.id, course_id=DEFAULT_COURSE, node_id=node_id,
                lesson_id=node_id or "practice", mode="lesson" if node_id else "practice", is_practice=node_id is None,
                status="completed", exercises=[], queue=[], total=9, solved=9, answers=9 + mistakes, mistakes=mistakes,
                started_at=now_ms - (9 - i) * 86_400_000, completed_at=now_ms - (9 - i) * 86_400_000 + 120_000, xp_earned=10,
            )
        )
    db.flush()


def _ensure_user(db: Session, username: str, **fields) -> tuple[User, bool]:
    user = db.scalar(select(User).where(User.username == username))
    if user:
        return user, False
    user = User(username=username, **fields)
    db.add(user)
    db.flush()
    return user, True


def seed_users(db: Session) -> User:
    now = clock.now_ms()
    learner, created = _ensure_user(
        db, DEMO_LEARNER_USERNAME, name="Chaitanya", avatar_color="#1cb0f6", joined_at=now,
        is_demo_learner=True, timezone="UTC",
    )
    if created:
        db.add(UserSettings(user_id=learner.id))
        apply_demo_progress(db, learner, now)
        db.refresh(learner, ["enrollments", "settings"])
        from app.services.gamification_service import sync_achievements

        sync_achievements(db, learner)  # baseline: don't announce already-earned tiers
        log.info("Created demo learner")

    for i, (name, week_xp, color, emoji, status) in enumerate(DEMO_RIVALS):
        _ensure_user(
            db, f"demo_rival_{i + 1}", name=name, avatar_color=color, avatar_emoji=emoji, status_emoji=status,
            joined_at=now, demo_role="rival", demo_week_xp=week_xp, league_id="silver",
        )

    for name, username, xp, color in DEMO_FRIENDS:
        friend, _ = _ensure_user(db, f"demo_{username.replace('.', '_')}"[:20], name=name, avatar_color=color,
                                 joined_at=now, demo_role="friend", xp_total=xp)
        if not db.get(Follow, (learner.id, friend.id)):
            db.add(Follow(follower_id=learner.id, followee_id=friend.id, created_at=now))
    # Two of the friends follow back.
    for friend in db.scalars(select(User).where(User.demo_role == "friend").order_by(User.id).limit(2)):
        if not db.get(Follow, (friend.id, learner.id)):
            db.add(Follow(follower_id=friend.id, followee_id=learner.id, created_at=now))
    db.flush()
    return learner


def run_seed(db: Session) -> None:
    seed_content(db)
    seed_users(db)


def main() -> None:
    from app.database.database import SessionLocal

    logging.basicConfig(level=logging.INFO)
    with SessionLocal() as db:
        run_seed(db)
        db.commit()
    print("Seed complete")


if __name__ == "__main__":
    main()
