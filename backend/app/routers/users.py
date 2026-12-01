from fastapi import APIRouter

from app.routers.deps import DB, Learner, state
from app.schemas.lesson import AttemptRef
from app.schemas.user import AppStateOut, EnrollRequest, ProfilePatch, ResetRequest, SettingsPatch
from app.services import hearts_service, lesson_service, user_service
from app.core import clock

router = APIRouter(prefix="/me", tags=["learner"])


@router.get("", response_model=AppStateOut)
def get_me(db: DB, user: Learner):
    """The demo learner's full state. No authentication in this MVP."""
    return state(db, user)


@router.patch("", response_model=AppStateOut)
def patch_me(body: ProfilePatch, db: DB, user: Learner):
    user_service.update_profile(db, user, body.model_dump(exclude_unset=True))
    return state(db, user)


@router.patch("/settings", response_model=AppStateOut)
def patch_settings(body: SettingsPatch, db: DB, user: Learner):
    user_service.update_settings(user, {k: v for k, v in body.model_dump(exclude_unset=True).items() if v is not None})
    return state(db, user)


@router.post("/courses", response_model=AppStateOut)
def enroll(body: EnrollRequest, db: DB, user: Learner):
    """Enroll in a course (if needed) and make it the active course."""
    user_service.enroll(db, user, body.course_id)
    return state(db, user)


@router.delete("/courses/{course_id}", response_model=AppStateOut)
def unenroll(course_id: str, db: DB, user: Learner):
    user_service.unenroll(db, user, course_id)
    return state(db, user)


@router.post("/reset", response_model=AppStateOut)
def reset(body: ResetRequest, db: DB, user: Learner):
    """`blank` wipes progress; `demo` restores the demo learner's starting progress."""
    user_service.reset(db, user, body.mode)
    return state(db, user)


@router.post("/hearts/lose", response_model=AppStateOut)
def lose_heart(db: DB, user: Learner):
    hearts_service.lose_heart(db, user, clock.now_ms())
    return state(db, user)


@router.post("/hearts/practice", response_model=AppStateOut)
def practice_heart(body: AttemptRef, db: DB, user: Learner):
    """Hearts earned by practice are granted when the practice session completes;
    this confirms it for a completed practice attempt (idempotent)."""
    attempt = lesson_service.latest_practice_attempt(db, user, body.attempt_id)
    if not attempt.heart_granted:
        hearts_service.gain_heart(user, clock.now_ms())
        attempt.heart_granted = True
    return state(db, user)
