from typing import Any, Literal

from pydantic import Field

from app.schemas.common import CamelModel
from app.schemas.user import AppStateOut


class LessonStartRequest(CamelModel):
    lesson_id: str = Field(min_length=1, max_length=24, description="Path node id, 'practice', 'pronunciation' or 'challenge'")
    # The client reports whether this browser supports speech recognition.
    speaking: bool = False


class LessonOut(CamelModel):
    attempt_id: str
    lesson_id: str
    course_id: str
    language: str
    tts_lang: str
    mode: str
    title: str
    is_practice: bool
    is_replay: bool
    exercises: list[dict[str, Any]] = Field(description="Exercises without their answers")
    queue: list[str]
    total: int
    solved: int
    status: str
    time_limit_ms: int | None = Field(None, description="Timed challenge: the server rejects answers after this")


class AnswerRequest(CamelModel):
    attempt_id: str = Field(max_length=36)
    exercise_id: str = Field(max_length=8)
    # Option index, list of words, text, transcript or matched pairs depending on kind.
    answer: int | str | list[str] | list[dict[str, str]] | None = None
    action: Literal["answer", "skip", "unavailable"] = "answer"


class AnswerOut(CamelModel):
    correct: bool
    solution: str
    note: str | None
    transcript: str | None
    score: int | None
    penalized: bool
    skipped: bool
    hearts: int
    failed: bool
    queue: list[str]
    solved: int
    total: int
    combo: int
    finished: bool


class AttemptRef(CamelModel):
    attempt_id: str = Field(max_length=36)


class AchievementUnlock(CamelModel):
    id: str
    title: str
    tier: int
    icon: str


class RewardOut(CamelModel):
    xp: int
    boosted: bool
    streak: int
    streak_extended: bool
    daily_goal_reached: bool
    heart_gained: bool
    perfect: bool
    accuracy: int
    duration_ms: int
    achievements: list[AchievementUnlock] = []


class CompleteOut(CamelModel):
    reward: RewardOut
    already_completed: bool
    state: AppStateOut


class PronunciationRequest(CamelModel):
    expected: str = Field(min_length=1, max_length=200)
    transcript: str = Field(max_length=400)


class PronunciationOut(CamelModel):
    correct: bool
    score: int | None
    note: str | None
    transcript: str
    expected: str
