from sqlalchemy import ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class NodeProgress(Base):
    """How many levels of a path node the learner has finished."""

    __tablename__ = "node_progress"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    node_id: Mapped[str] = mapped_column(ForeignKey("path_nodes.id"), primary_key=True)
    levels_completed: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[int] = mapped_column(Integer)


class ChestClaim(Base):
    """Primary key (user, node) makes double-claiming impossible."""

    __tablename__ = "chest_claims"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    node_id: Mapped[str] = mapped_column(ForeignKey("path_nodes.id"), primary_key=True)
    gems: Mapped[int] = mapped_column(Integer)
    claimed_at: Mapped[int] = mapped_column(Integer)
