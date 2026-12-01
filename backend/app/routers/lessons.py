from fastapi import APIRouter

from app.routers.deps import DB, Learner, state
from app.schemas.lesson import (
    AnswerOut,
    AnswerRequest,
    AttemptRef,
    CompleteOut,
    LessonOut,
    LessonStartRequest,
)
from app.services import lesson_service

router = APIRouter(tags=["lessons"])


@router.post("/lessons/start", response_model=LessonOut)
def start(body: LessonStartRequest, db: DB, user: Learner):
    """Generate a lesson. Exercises are returned without answers."""
    attempt, course = lesson_service.start(db, user, body.lesson_id, body.speaking)
    view = lesson_service.attempt_view(attempt, course)
    db.commit()
    return view


@router.post("/lessons/answer", response_model=AnswerOut)
def answer(body: AnswerRequest, db: DB, user: Learner):
    """Check the answer to the current exercise. `action=skip` counts as wrong;
    `action=unavailable` drops a listening/speaking exercise without penalty."""
    result = lesson_service.answer(db, user, body.attempt_id, body.exercise_id, body.answer, body.action)
    db.commit()
    return result


@router.post("/lessons/complete", response_model=CompleteOut)
def complete(body: AttemptRef, db: DB, user: Learner):
    """Validate and reward a finished lesson. Idempotent: repeating the call
    returns the same reward without paying it again."""
    attempt, _, already = lesson_service.complete(db, user, body.attempt_id)
    return {"reward": attempt.reward, "already_completed": already, "state": state(db, user)}


@router.post("/lessons/abandon", response_model=AttemptRef)
def abandon(body: AttemptRef, db: DB, user: Learner):
    attempt = lesson_service.abandon(db, user, body.attempt_id)
    db.commit()
    return {"attempt_id": attempt.id}
