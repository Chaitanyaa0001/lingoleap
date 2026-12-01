from typing import Literal

from pydantic import Field

from app.core.constants import AVATAR_COLOR_PATTERN
from app.schemas.common import CamelModel

Theme = Literal["system", "light", "dark"]
NodeStatus = Literal["completed", "active", "locked"]


class ProfileOut(CamelModel):
    name: str
    username: str
    email: str
    joined_at: int
    avatar_color: str
    status: str | None
    timezone: str


class SettingsOut(CamelModel):
    theme: Theme
    sound: bool
    animations: bool
    motivational: bool
    listening: bool
    speaking: bool
    daily_goal: int


class CourseProgressOut(CamelModel):
    levels: dict[str, int]
    claimed_chests: list[str]
    status: dict[str, NodeStatus]
    words_learned: int
    units_completed: int


class DailyOut(CamelModel):
    date: str
    xp: int
    lessons: int
    perfect: int
    best_combo: int
    claimed: list[str]


class StatsOut(CamelModel):
    lessons: int
    perfect: int
    top3: int


class QuestOut(CamelModel):
    id: str
    title: str
    metric: str
    icon: str
    goal: int
    progress: int
    reward: int
    complete: bool
    claimed: bool


class LeagueInfo(CamelModel):
    id: str
    name: str
    color: str
    dark: str


class LeagueSummary(CamelModel):
    league: LeagueInfo
    rank: int
    total: int
    zone: Literal["promotion", "safe", "demotion"]
    days_left: int
    promotion_spots: int
    demotion_spots: int


class FriendOut(CamelModel):
    id: int
    name: str
    xp: int
    avatar_color: str
    is_demo: bool


class SocialOut(CamelModel):
    following: list[FriendOut]
    followers: int


class MistakeOut(CamelModel):
    course_id: str
    prompt: str
    solution: str


class ShopItemOut(CamelModel):
    id: str
    title: str
    price: int


class UserRef(CamelModel):
    id: int
    is_demo_learner: bool


class AppStateOut(CamelModel):
    """Everything the UI needs in one request (mirrors the frontend AppState)."""

    user: UserRef
    profile: ProfileOut
    settings: SettingsOut
    active_course: str | None
    courses: list[str]
    progress: dict[str, CourseProgressOut]
    xp: int
    weekly_xp: int
    xp_by_day: dict[str, int]
    gems: int
    hearts: int
    max_hearts: int
    next_heart_at: int | None
    streak: int
    longest_streak: int
    last_active: str | None
    practiced_today: bool
    today: str
    active_days: list[str]
    frozen_days: list[str]
    streak_freezes: int
    max_streak_freezes: int
    boost_until: int | None
    daily: DailyOut
    month_lessons: int
    stats: StatsOut
    quests: list[QuestOut]
    league: LeagueSummary
    social: SocialOut
    shop: list[ShopItemOut]
    mistakes: list[MistakeOut]
    server_time: int


# ---- requests -------------------------------------------------------------


class ProfilePatch(CamelModel):
    name: str | None = Field(None, min_length=1, max_length=30)
    username: str | None = Field(None, min_length=3, max_length=20)
    email: str | None = Field(None, max_length=120)
    avatar_color: str | None = Field(None, pattern=AVATAR_COLOR_PATTERN)
    status: str | None = None
    timezone: str | None = Field(None, max_length=64)


class SettingsPatch(CamelModel):
    theme: Theme | None = None
    sound: bool | None = None
    animations: bool | None = None
    motivational: bool | None = None
    listening: bool | None = None
    speaking: bool | None = None
    daily_goal: Literal[10, 20, 30, 50] | None = None


class EnrollRequest(CamelModel):
    course_id: str = Field(min_length=2, max_length=8)


class ResetRequest(CamelModel):
    mode: Literal["blank", "demo"] = "blank"


class LearningPathNode(CamelModel):
    id: str
    unit_id: str
    kind: str
    title: str
    levels: int
    levels_completed: int
    status: NodeStatus


class LearningPathOut(CamelModel):
    course_id: str
    current_node_id: str | None
    nodes: list[LearningPathNode]
