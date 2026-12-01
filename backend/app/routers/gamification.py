from fastapi import APIRouter

from app.core.constants import ACHIEVEMENTS
from app.routers.deps import DB, Learner, state
from app.schemas.gamification import (
    AchievementDef,
    AchievementProgress,
    ChestOut,
    LeaderboardOut,
    PurchaseOut,
    PurchaseRequest,
    QuestClaimOut,
)
from app.schemas.user import QuestOut
from app.services import gamification_service, leaderboard_service

router = APIRouter()


@router.post("/shop/purchase", response_model=PurchaseOut, tags=["shop"])
def purchase(body: PurchaseRequest, db: DB, user: Learner):
    """Buy refill (350), freeze (200) or boost (100). Prices and balances are
    checked on the server. Send a `requestId` to make retries safe."""
    charged = gamification_service.purchase(db, user, body.item, body.request_id)
    return {"item": body.item, "charged": charged, "state": state(db, user)}


@router.post("/chests/{node_id}/claim", response_model=ChestOut, tags=["chests"])
def claim_chest(node_id: str, db: DB, user: Learner):
    gems = gamification_service.claim_chest(db, user, node_id)
    return {"gems": gems, "state": state(db, user)}


@router.get("/quests", response_model=list[QuestOut], tags=["quests"])
def quests(db: DB, user: Learner):
    result = gamification_service.quests_for(db, user)
    db.commit()
    return result


@router.post("/quests/{quest_id}/claim", response_model=QuestClaimOut, tags=["quests"])
def claim_quest(quest_id: str, db: DB, user: Learner):
    reward = gamification_service.claim_quest(db, user, quest_id)
    return {"reward": reward, "state": state(db, user)}


@router.get("/leaderboard", response_model=LeaderboardOut, tags=["leaderboard"])
def leaderboard(db: DB, user: Learner):
    """Weekly league. Other members are simulated demo accounts (`isDemo`)."""
    result = leaderboard_service.leaderboard(db, user)
    db.commit()
    return result


@router.get("/achievements", response_model=list[AchievementDef], tags=["achievements"])
def achievement_defs():
    return [{**a, "description": a["description"].replace("{goal}", str(a["tiers"][0]))} for a in ACHIEVEMENTS]


@router.get("/me/achievements", response_model=list[AchievementProgress], tags=["achievements"])
def my_achievements(db: DB, user: Learner):
    gamification_service.sync_achievements(db, user)
    result = gamification_service.achievements_for(db, user)
    db.commit()
    return result
