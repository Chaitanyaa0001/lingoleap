"""Game rules and definitions, ported from frontend/lib/store.ts + gamification.ts.

This module is now the single source of truth for every rule that affects
rewards. The frontend only displays these values.
"""

DEMO_LEARNER_USERNAME = "chaitanya934357"

# Hearts
MAX_HEARTS = 5
HEART_REGEN_MS = 4 * 60 * 60 * 1000
HEART_REFILL_COST = 350

# Streak freezes / boost
MAX_STREAK_FREEZES = 2
STREAK_FREEZE_COST = 200
BOOST_COST = 100
BOOST_DURATION_MS = 15 * 60 * 1000
BOOST_MULTIPLIER = 2

# XP per lesson type
XP_LESSON = 10
XP_TROPHY = 20
XP_REPLAY = 5
XP_PRACTICE = 10
XP_CHALLENGE = 20
# Timed challenge: answer every exercise before the clock runs out.
CHALLENGE_TIME_MS = 90_000
CHALLENGE_GRACE_MS = 3_000  # network latency allowance on the server-side deadline

DAILY_GOALS = (10, 20, 30, 50)
# LingoLeap is an English → German course.
DEFAULT_COURSE = "de"
STARTING_GEMS = 500

# Lesson modes that are practice sessions (no hearts lost, +1 heart on finish)
PRACTICE_LESSON_IDS = ("practice", "pronunciation", "challenge")

SHOP_ITEMS = {
    "refill": {"title": "Refill Hearts", "price": HEART_REFILL_COST},
    "freeze": {"title": "Streak Freeze", "price": STREAK_FREEZE_COST},
    "boost": {"title": "Double or Nothing", "price": BOOST_COST},
}

# Daily quests. Rewards are gems, as in the existing frontend.
DAILY_QUESTS = [
    {"id": "q-xp", "title": "Earn {goal} XP", "metric": "xp", "goal": "dailyGoal", "reward": 10, "icon": "bolt"},
    {"id": "q-lessons", "title": "Complete {goal} lessons", "metric": "lessons", "goal": 2, "reward": 15, "icon": "book"},
    {"id": "q-combo", "title": "Get {goal} in a row correct", "metric": "combo", "goal": 5, "reward": 20, "icon": "target"},
]
MONTHLY_CHALLENGE_LESSONS = 30

# Leagues
LEAGUES = [
    {"id": "bronze", "name": "Bronze", "color": "#cd7f4f", "dark": "#a8613a"},
    {"id": "silver", "name": "Silver", "color": "#c4d3dc", "dark": "#8ea4b1"},
    {"id": "gold", "name": "Gold", "color": "#ffc800", "dark": "#e5a500"},
    {"id": "sapphire", "name": "Sapphire", "color": "#1cb0f6", "dark": "#1899d6"},
    {"id": "ruby", "name": "Ruby", "color": "#ff4b4b", "dark": "#ea2b2b"},
]
LEAGUE_IDS = [lg["id"] for lg in LEAGUES]
LEAGUE_SIZE = 30
PROMOTION_SPOTS = 12
DEMOTION_SPOTS = 5

STATUS_EMOJIS = ["😎", "🎉", "💪", "👀", "🍿", "🇺🇸", "🐸", "💯", "🔥", "🏆", "🌮", "😺"]
AVATAR_COLOR_PATTERN = r"^#[0-9a-fA-F]{6}$"

# Achievements: (id, title, metric, tiers, color, icon, description template)
ACHIEVEMENTS = [
    {"id": "wildfire", "title": "Wildfire", "metric": "streak", "tiers": [3, 7, 14, 30, 60, 100], "color": "#ff9600", "icon": "🔥", "description": "Reach a {goal} day streak"},
    {"id": "sage", "title": "Sage", "metric": "xp", "tiers": [100, 250, 500, 1000, 2000, 5000], "color": "#58cc02", "icon": "⚡", "description": "Earn {goal} XP"},
    {"id": "scholar", "title": "Scholar", "metric": "words", "tiers": [10, 25, 50, 100, 200], "color": "#ff4b4b", "icon": "📚", "description": "Learn {goal} new words in a single course"},
    {"id": "sharpshooter", "title": "Sharpshooter", "metric": "perfect", "tiers": [1, 5, 10, 25, 50], "color": "#ce82ff", "icon": "🎯", "description": "Complete {goal} lessons with no mistakes"},
    {"id": "conqueror", "title": "Conqueror", "metric": "units", "tiers": [1, 2, 3, 5, 10], "color": "#1cb0f6", "icon": "🏆", "description": "Complete {goal} units"},
    {"id": "dedicated", "title": "Dedicated", "metric": "lessons", "tiers": [5, 10, 25, 50, 100], "color": "#00cd9c", "icon": "🎓", "description": "Complete {goal} lessons"},
]

# Simulated demo learners (clearly flagged is_demo in the API). weekXp is
# what each will have earned by the end of a week.
DEMO_RIVALS = [
    ("Ahmad", 520, "#ffc800", "🧔", None), ("Vlad", 410, "#1cb0f6", None, None),
    ("Василиса", 330, "#ff86d0", "👩‍🦱", None), ("j9GRZNQw", 300, "#ce82ff", "🤓", "😎"),
    ("Its Liaspring607", 275, "#ce82ff", None, None), ("ZENTHOS", 250, "#ff4b4b", "🧑‍🎤", None),
    ("llamas", 160, "#ff86d0", "🦙", "🐸"), ("Егор Мишарин", 130, "#00cd9c", "🧑‍🦲", None),
    ("dolzat", 110, "#ffc800", "👧", "🎉"), ("Maryam Sidiqa Sumantri", 85, "#1cb0f6", None, None),
    ("Lucas P.", 78, "#58cc02", None, None), ("Hana", 70, "#ff9600", "👩‍🎨", None),
    ("Kenji", 62, "#ce82ff", None, None), ("Priya S", 55, "#ff4b4b", None, None),
    ("Mateo", 48, "#1cb0f6", "🧑", None), ("Olga", 40, "#00cd9c", None, None),
    ("Samuel", 33, "#ffc800", None, None), ("Aïcha", 28, "#ff86d0", "👩", None),
    ("Tom", 20, "#58cc02", None, None), ("Bianca", 15, "#ff9600", None, None),
    ("Ravi", 12, "#1cb0f6", None, None), ("Noor", 10, "#ce82ff", None, None),
    ("Felix", 6, "#ff4b4b", None, None), ("Yuki", 4, "#00cd9c", None, None),
    ("Diego", 3, "#ffc800", None, None), ("Ines", 2, "#ff86d0", None, None),
    ("Omar", 1, "#58cc02", None, None), ("Zoe", 0, "#1cb0f6", None, None),
    ("Pavel", 0, "#ff9600", None, None),
]  # 29 rivals + the learner = 30 per league

DEMO_FRIENDS = [
    ("Sofia", "sofia.learns", 4210, "#ff86d0"),
    ("Marco", "marcopolo", 2875, "#1cb0f6"),
    ("Amelia", "ameliaa", 1290, "#ffc800"),
]
