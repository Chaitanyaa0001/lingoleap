"""Learners, their settings and course enrollments. Timestamps are epoch ms."""

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("gems >= 0", name="ck_user_gems"),
        CheckConstraint("hearts BETWEEN 0 AND 5", name="ck_user_hearts"),
        CheckConstraint("streak_freezes BETWEEN 0 AND 2", name="ck_user_freezes"),
        CheckConstraint("xp_total >= 0", name="ck_user_xp"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(30))
    username: Mapped[str] = mapped_column(String(20), unique=True)
    email: Mapped[str | None] = mapped_column(String(120), unique=True, nullable=True)
    avatar_color: Mapped[str] = mapped_column(String(7), default="#1cb0f6")
    avatar_emoji: Mapped[str | None] = mapped_column(String(16), nullable=True)
    status_emoji: Mapped[str | None] = mapped_column(String(16), nullable=True)
    timezone: Mapped[str] = mapped_column(String(64), default="UTC")
    joined_at: Mapped[int] = mapped_column(Integer)

    # None for real learners; "rival" / "friend" for simulated demo accounts.
    demo_role: Mapped[str | None] = mapped_column(String(10), nullable=True, index=True)
    demo_week_xp: Mapped[int] = mapped_column(Integer, default=0)
    # True for the single built-in demo learner (no authentication in this MVP).
    is_demo_learner: Mapped[bool] = mapped_column(Boolean, default=False)

    active_course_id: Mapped[str | None] = mapped_column(ForeignKey("courses.id"), nullable=True)
    xp_total: Mapped[int] = mapped_column(Integer, default=0)
    gems: Mapped[int] = mapped_column(Integer, default=0)
    hearts: Mapped[int] = mapped_column(Integer, default=5)
    hearts_updated_at: Mapped[int] = mapped_column(Integer, default=0)
    streak: Mapped[int] = mapped_column(Integer, default=0)
    longest_streak: Mapped[int] = mapped_column(Integer, default=0)
    last_active_date: Mapped[str | None] = mapped_column(String(10), nullable=True)
    streak_freezes: Mapped[int] = mapped_column(Integer, default=0)
    boost_until: Mapped[int | None] = mapped_column(Integer, nullable=True)

    league_id: Mapped[str] = mapped_column(String(10), default="silver")
    league_week_start: Mapped[str | None] = mapped_column(String(10), nullable=True)
    top3_finishes: Mapped[int] = mapped_column(Integer, default=0)

    settings: Mapped["UserSettings"] = relationship(uselist=False, cascade="all, delete-orphan")
    enrollments: Mapped[list["Enrollment"]] = relationship(order_by="Enrollment.enrolled_at", cascade="all, delete-orphan")


class UserSettings(Base):
    __tablename__ = "user_settings"
    __table_args__ = (
        CheckConstraint("theme IN ('system','light','dark')", name="ck_settings_theme"),
        CheckConstraint("daily_goal IN (10,20,30,50)", name="ck_settings_goal"),
    )

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    theme: Mapped[str] = mapped_column(String(8), default="system")
    sound: Mapped[bool] = mapped_column(Boolean, default=True)
    animations: Mapped[bool] = mapped_column(Boolean, default=True)
    motivational: Mapped[bool] = mapped_column(Boolean, default=True)
    listening: Mapped[bool] = mapped_column(Boolean, default=True)
    speaking: Mapped[bool] = mapped_column(Boolean, default=True)
    daily_goal: Mapped[int] = mapped_column(Integer, default=10)


class Enrollment(Base):
    __tablename__ = "enrollments"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    course_id: Mapped[str] = mapped_column(ForeignKey("courses.id"), primary_key=True)
    enrolled_at: Mapped[int] = mapped_column(Integer)
