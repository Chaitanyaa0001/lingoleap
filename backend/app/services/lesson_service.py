"""Lesson sessions: start → answer (× n) → complete | abandon.

The client never decides correctness or rewards:
* exercises (with answers) live in lesson_attempts; the client gets a sanitized copy
* every answer is checked here; wrong answers cost hearts and are re-queued
* completion requires an empty queue and pays out exactly once
"""

from __future__ import annotations

import secrets
import uuid

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core import clock
from app.core.constants import (
    BOOST_MULTIPLIER,
    CHALLENGE_GRACE_MS,
    CHALLENGE_TIME_MS,
    DEFAULT_COURSE,
    PRACTICE_LESSON_IDS,
    XP_CHALLENGE,
    XP_LESSON,
    XP_PRACTICE,
    XP_REPLAY,
    XP_TROPHY,
)
from app.core.exceptions import AppError, bad_request, conflict, forbidden, not_found
from app.models import Course, Enrollment, LessonAttempt, Mistake, User
from app.services import (
    course_service,
    exercise_service,
    gamification_service,
    hearts_service,
    progress_service,
    streak_service,
)

# Repeated starts of the same lesson within this window reuse the session.
DUPLICATE_START_WINDOW_MS = 10_000

LESSON_TITLES = {"practice": "Practice", "pronunciation": "Pronunciation practice", "challenge": "Timed challenge"}


# --------------------------------------------------------------------------
# Views
# --------------------------------------------------------------------------


def attempt_view(attempt: LessonAttempt, course: Course) -> dict:
    by_id = {e["id"]: exercise_service.public_exercise(e) for e in attempt.exercises}
    return {
        "attemptId": attempt.id,
        "lessonId": attempt.lesson_id,
        "courseId": course.id,
        "language": course.language,
        "ttsLang": course.tts_lang,
        "mode": attempt.mode,
        "title": _title(attempt),
        "isPractice": attempt.is_practice,
        "isReplay": attempt.is_replay,
        "exercises": list(by_id.values()),
        "queue": attempt.queue,
        "total": attempt.total,
        "solved": attempt.solved,
        "status": attempt.status,
        "timeLimitMs": time_limit(attempt),
    }


def time_limit(attempt: LessonAttempt) -> int | None:
    return CHALLENGE_TIME_MS if attempt.lesson_id == "challenge" else None


def _check_deadline(attempt: LessonAttempt, now: int) -> None:
    """Timed challenges are enforced here, not by the browser's countdown."""
    limit = time_limit(attempt)
    if limit is not None and now > attempt.started_at + limit + CHALLENGE_GRACE_MS:
        raise conflict("TIME_UP", "Time's up! Start a new challenge to try again")


def _title(attempt: LessonAttempt) -> str:
    return LESSON_TITLES.get(attempt.lesson_id, attempt.mode.capitalize())


def _get_attempt(db: Session, user: User, attempt_id: str) -> LessonAttempt:
    attempt = db.get(LessonAttempt, attempt_id)
    if not attempt or attempt.user_id != user.id:
        raise not_found("Lesson session")
    return attempt


# --------------------------------------------------------------------------
# Start
# --------------------------------------------------------------------------


def start(db: Session, user: User, lesson_id: str, speaking: bool) -> tuple[LessonAttempt, Course]:
    now = clock.now_ms()
    listening = user.settings.listening
    speaking = speaking and user.settings.speaking

    if lesson_id in PRACTICE_LESSON_IDS:
        course = course_service.get_course(db, user.active_course_id or DEFAULT_COURSE)
        progress = progress_service.load_progress(db, user.id, course)
        units = progress_service.learned_units(course, progress)
        mode, node, level, is_practice, is_replay = lesson_id, None, 1, True, False
        if lesson_id == "pronunciation":
            speaking = True  # the client only offers it when recognition is supported
        if lesson_id == "challenge":
            listening = speaking = False  # timed: no audio exercises
    else:
        node = course_service.get_node(db, lesson_id)
        if node.kind == "chest":
            raise bad_request("NOT_A_LESSON", "Chests are claimed, not played")
        course = course_service.get_course(db, node.unit.course_id)
        if not db.get(Enrollment, (user.id, course.id)):
            raise forbidden("NOT_ENROLLED", "Enroll in this course first")
        progress = progress_service.load_progress(db, user.id, course)
        status = progress_service.path_status(course, progress)[node.id]
        if status == "locked":
            raise forbidden("NODE_LOCKED", "Complete all levels above to unlock this lesson")
        is_replay = status == "completed"
        level = 1 if is_replay else progress.levels.get(node.id, 0)
        unit_index = next(i for i, u in enumerate(course.units) if u.id == node.unit_id)
        # Unit reviews cover everything up to and including this unit.
        units = course.units[: unit_index + 1] if node.kind == "trophy" else [course.units[unit_index]]
        mode, is_practice = node.kind, False

    if not is_practice and user.hearts <= 0:
        raise conflict("OUT_OF_HEARTS", "You ran out of hearts")

    # A duplicate "start" (React runs effects twice in development, a double
    # click, a retried request) returns the session that was just created
    # instead of replacing it, so the browser never holds an abandoned one.
    recent = db.scalar(
        select(LessonAttempt)
        .where(
            LessonAttempt.user_id == user.id,
            LessonAttempt.status == "active",
            LessonAttempt.lesson_id == lesson_id,
            LessonAttempt.answers == 0,
            LessonAttempt.started_at >= now - DUPLICATE_START_WINDOW_MS,
        )
        .order_by(LessonAttempt.started_at.desc())
    )
    if recent:
        return recent, course

    # Only one live session per learner.
    db.execute(
        update(LessonAttempt)
        .where(LessonAttempt.user_id == user.id, LessonAttempt.status == "active")
        .values(status="abandoned", completed_at=now)
    )

    exercises = exercise_service.generate_lesson(
        vocab=course_service.vocab_dicts(units),
        sentences=course_service.sentence_dicts(units),
        mode=mode,
        level=level,
        seed=secrets.token_hex(8),
        listening=listening,
        speaking=speaking,
    )
    attempt = LessonAttempt(
        id=str(uuid.uuid4()),
        user_id=user.id,
        course_id=course.id,
        node_id=node.id if node else None,
        lesson_id=lesson_id,
        mode=mode,
        level=level,
        is_practice=is_practice,
        is_replay=is_replay,
        status="active",
        exercises=exercises,
        queue=[e["id"] for e in exercises],
        total=len(exercises),
        started_at=now,
    )
    db.add(attempt)
    db.flush()
    return attempt, course


# --------------------------------------------------------------------------
# Answer
# --------------------------------------------------------------------------


def answer(db: Session, user: User, attempt_id: str, exercise_id: str, value, action: str) -> dict:
    attempt = _get_attempt(db, user, attempt_id)
    if attempt.status != "active":
        raise conflict("LESSON_NOT_ACTIVE", f"This lesson is {attempt.status}")
    exercise = next((e for e in attempt.exercises if e["id"] == exercise_id), None)
    if not exercise:
        raise not_found(f"Exercise '{exercise_id}'")
    if not attempt.queue or attempt.queue[0] != exercise_id:
        raise conflict("EXERCISE_OUT_OF_ORDER", "This is not the current exercise")
    if not attempt.is_practice and user.hearts <= 0:
        raise conflict("OUT_OF_HEARTS", "You ran out of hearts")

    queue = list(attempt.queue)
    now = clock.now_ms()
    _check_deadline(attempt, now)

    # "Can't listen / speak now": drop the exercise without penalty and
    # switch that exercise type off, as in the original app.
    if action == "unavailable":
        if exercise["kind"] not in ("listen", "speak"):
            raise bad_request("NOT_SKIPPABLE", "Only listening and speaking exercises can be turned off")
        if exercise["kind"] == "listen":
            user.settings.listening = False
        else:
            user.settings.speaking = False
        queue.pop(0)
        attempt.queue = queue
        attempt.total -= 1
        return _answer_view(attempt, user, None, skipped=True)

    if action == "skip":
        result = exercise_service.CheckResult(False, exercise_service.check_answer(exercise, _placeholder(exercise)).solution)
        if exercise["kind"] == "speak":
            result.penalize = False
    else:
        try:
            result = exercise_service.check_answer(exercise, value)
        except exercise_service.InvalidAnswer as exc:
            raise AppError(422, "INVALID_ANSWER", str(exc)) from exc

    attempt.answers += 1
    queue.pop(0)
    if result.correct:
        attempt.solved += 1
        attempt.combo += 1
        attempt.best_combo = max(attempt.best_combo, attempt.combo)
    else:
        attempt.combo = 0
        if result.penalize:
            attempt.mistakes += 1
            queue.append(exercise_id)  # asked again at the end
            db.add(Mistake(user_id=user.id, course_id=attempt.course_id, prompt=exercise_service.prompt_of(exercise)[:240],
                           solution=result.solution[:240], created_at=now))
            if not attempt.is_practice:
                hearts_service.lose_heart(db, user, now)
        else:
            # Speech misses don't cost hearts and aren't repeated.
            attempt.solved += 1
    attempt.queue = queue
    return _answer_view(attempt, user, result)


def _placeholder(ex: dict):
    return {"select": 0, "assist": 0, "translate": [], "listen": [], "fill": "", "type": "", "match": [], "speak": ""}[ex["kind"]]


def _answer_view(attempt: LessonAttempt, user: User, result, skipped: bool = False) -> dict:
    failed = not attempt.is_practice and user.hearts <= 0
    return {
        "correct": bool(result and result.correct),
        "solution": result.solution if result else "",
        "note": result.note if result else None,
        "transcript": result.transcript if result else None,
        "score": result.score if result else None,
        "penalized": bool(result and not result.correct and result.penalize),
        "skipped": skipped,
        "hearts": user.hearts,
        "failed": failed,
        "queue": attempt.queue,
        "solved": attempt.solved,
        "total": attempt.total,
        "combo": attempt.combo,
        "finished": not attempt.queue,
    }


# --------------------------------------------------------------------------
# Complete / abandon
# --------------------------------------------------------------------------


def complete(db: Session, user: User, attempt_id: str) -> tuple[LessonAttempt, list[dict], bool]:
    """Returns (attempt, newly unlocked achievements, already_completed)."""
    attempt = _get_attempt(db, user, attempt_id)
    if attempt.status == "completed":
        return attempt, [], True  # idempotent: same reward, paid once
    if attempt.status != "active":
        raise conflict("LESSON_NOT_ACTIVE", f"This lesson is {attempt.status}")
    if attempt.queue:
        raise conflict("LESSON_NOT_FINISHED", "Answer every exercise before completing the lesson")
    if not attempt.is_practice and user.hearts <= 0:
        raise conflict("OUT_OF_HEARTS", "You ran out of hearts")

    now = clock.now_ms()
    _check_deadline(attempt, now)
    # Claim the completion atomically; a concurrent duplicate gets rowcount 0.
    claimed = db.execute(
        update(LessonAttempt)
        .where(LessonAttempt.id == attempt.id, LessonAttempt.status == "active")
        .values(status="completed", completed_at=now)
    )
    if claimed.rowcount == 0:
        db.refresh(attempt)
        return attempt, [], True
    db.refresh(attempt)

    base = XP_CHALLENGE if attempt.lesson_id == "challenge" else XP_PRACTICE if attempt.is_practice else XP_REPLAY if attempt.is_replay else XP_TROPHY if attempt.mode == "trophy" else XP_LESSON
    boosted = bool(user.boost_until and user.boost_until > now)
    xp = base * (BOOST_MULTIPLIER if boosted else 1)

    if attempt.node_id and not attempt.is_replay:
        progress_service.set_level(db, user.id, course_service.get_node(db, attempt.node_id), now)

    today = gamification_service.today_key(user, now)
    day = streak_service.day_row(db, user.id, today)
    goal = user.settings.daily_goal
    goal_reached = day.xp < goal <= day.xp + xp
    perfect = attempt.mistakes == 0
    day.xp += xp
    day.lessons += 1
    day.perfect += 1 if perfect else 0
    day.best_combo = max(day.best_combo, attempt.best_combo)

    extended = streak_service.register_lesson_day(user, today)
    user.xp_total += xp

    heart_gained = False
    if attempt.is_practice:
        heart_gained = hearts_service.gain_heart(user, now)
        attempt.heart_granted = True

    attempt.xp_earned = xp
    duration = now - attempt.started_at
    accuracy = round((attempt.answers - attempt.mistakes) / max(1, attempt.answers) * 100)
    attempt.reward = {
        "xp": xp,
        "boosted": boosted,
        "streak": user.streak,
        "streakExtended": extended,
        "dailyGoalReached": goal_reached,
        "heartGained": heart_gained,
        "perfect": perfect,
        "accuracy": accuracy,
        "durationMs": duration,
    }
    db.flush()
    unlocked = gamification_service.sync_achievements(db, user)
    attempt.reward = {**attempt.reward, "achievements": unlocked}
    return attempt, unlocked, False


def abandon(db: Session, user: User, attempt_id: str) -> LessonAttempt:
    attempt = _get_attempt(db, user, attempt_id)
    if attempt.status == "active":
        attempt.status = "abandoned"
        attempt.completed_at = clock.now_ms()
    return attempt


def latest_practice_attempt(db: Session, user: User, attempt_id: str) -> LessonAttempt:
    attempt = _get_attempt(db, user, attempt_id)
    if not attempt.is_practice or attempt.status != "completed":
        raise conflict("NOT_A_COMPLETED_PRACTICE", "Hearts are earned by completing a practice session")
    return attempt

