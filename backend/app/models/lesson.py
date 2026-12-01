from sqlalchemy import JSON, Boolean, CheckConstraint, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class LessonAttempt(Base):
    """Server-side state of one lesson session.

    `exercises` keeps the full exercises *including answers*; the client only
    ever receives a sanitized copy. `queue` is the ordered list of exercise ids
    still to answer (wrong answers are appended again, like the real thing).
    """

    __tablename__ = "lesson_attempts"
    __table_args__ = (
        CheckConstraint("status IN ('active','completed','abandoned')", name="ck_attempt_status"),
        Index("ix_attempt_user_status", "user_id", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    course_id: Mapped[str] = mapped_column(ForeignKey("courses.id"))
    node_id: Mapped[str | None] = mapped_column(ForeignKey("path_nodes.id"), nullable=True)
    lesson_id: Mapped[str] = mapped_column(String(24))
    mode: Mapped[str] = mapped_column(String(16))
    level: Mapped[int] = mapped_column(Integer, default=0)
    is_practice: Mapped[bool] = mapped_column(Boolean, default=False)
    is_replay: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(10), default="active")

    exercises: Mapped[list] = mapped_column(JSON)
    queue: Mapped[list] = mapped_column(JSON)
    total: Mapped[int] = mapped_column(Integer)
    solved: Mapped[int] = mapped_column(Integer, default=0)
    answers: Mapped[int] = mapped_column(Integer, default=0)
    mistakes: Mapped[int] = mapped_column(Integer, default=0)
    combo: Mapped[int] = mapped_column(Integer, default=0)
    best_combo: Mapped[int] = mapped_column(Integer, default=0)

    started_at: Mapped[int] = mapped_column(Integer)
    completed_at: Mapped[int | None] = mapped_column(Integer, nullable=True)
    xp_earned: Mapped[int] = mapped_column(Integer, default=0)
    reward: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    heart_granted: Mapped[bool] = mapped_column(Boolean, default=False)
