"""Import every model so Base.metadata is complete (used by Alembic)."""

from app.models.activity import DailyActivity, Mistake, Purchase, QuestClaim  # noqa: F401
from app.models.achievement import UserAchievement  # noqa: F401
from app.models.course import Course, CourseSound, GuideTip, PathNode, Sentence, SentenceAlternative, Unit, Vocab  # noqa: F401
from app.models.lesson import LessonAttempt  # noqa: F401
from app.models.progress import ChestClaim, NodeProgress  # noqa: F401
from app.models.social import Follow  # noqa: F401
from app.models.user import Enrollment, User, UserSettings  # noqa: F401
