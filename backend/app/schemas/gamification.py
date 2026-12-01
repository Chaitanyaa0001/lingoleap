from typing import Literal

from pydantic import Field

from app.schemas.common import CamelModel
from app.schemas.user import AppStateOut, LeagueInfo


class PurchaseRequest(CamelModel):
    item: Literal["refill", "freeze", "boost"]
    # Idempotency key: retries with the same id are charged only once.
    request_id: str | None = Field(None, min_length=8, max_length=64)


class PurchaseOut(CamelModel):
    item: str
    charged: bool
    state: AppStateOut


class ChestOut(CamelModel):
    gems: int
    state: AppStateOut


class QuestClaimOut(CamelModel):
    reward: int
    state: AppStateOut


class AchievementDef(CamelModel):
    id: str
    title: str
    metric: str
    tiers: list[int]
    color: str
    icon: str
    description: str


class AchievementProgress(CamelModel):
    id: str
    title: str
    metric: str
    icon: str
    color: str
    tiers: list[int]
    level: int
    value: int
    goal: int
    description: str
    maxed: bool


class LeaderboardUser(CamelModel):
    id: int
    name: str
    xp: int
    rank: int
    avatar_color: str
    avatar_emoji: str | None
    status: str | None
    is_me: bool
    is_demo: bool


class LeaderboardOut(CamelModel):
    league: LeagueInfo
    leagues: list[LeagueInfo]
    league_index: int
    week_start: str
    days_left: int
    promotion_spots: int
    demotion_spots: int
    rank: int
    zone: str
    users: list[LeaderboardUser]
    simulated: bool = Field(description="Other league members are simulated demo accounts")
