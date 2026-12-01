"""Course content (read-only, seeded). IDs match the frontend: de, de-u1, de-u1-n1."""

from sqlalchemy import CheckConstraint, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class Course(Base):
    __tablename__ = "courses"

    id: Mapped[str] = mapped_column(String(8), primary_key=True)
    language: Mapped[str] = mapped_column(String(40))
    tts_lang: Mapped[str] = mapped_column(String(10))
    learners: Mapped[str] = mapped_column(String(40))
    position: Mapped[int] = mapped_column(Integer)

    units: Mapped[list["Unit"]] = relationship(back_populates="course", order_by="Unit.position")
    sounds: Mapped[list["CourseSound"]] = relationship(order_by="CourseSound.position")


class Unit(Base):
    __tablename__ = "units"
    __table_args__ = (UniqueConstraint("course_id", "position"),)

    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    course_id: Mapped[str] = mapped_column(ForeignKey("courses.id"), index=True)
    section: Mapped[int] = mapped_column(Integer)
    number: Mapped[int] = mapped_column(Integer)
    position: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(200))
    color: Mapped[str] = mapped_column(String(16))

    course: Mapped[Course] = relationship(back_populates="units")
    nodes: Mapped[list["PathNode"]] = relationship(order_by="PathNode.position")
    vocab: Mapped[list["Vocab"]] = relationship(order_by="Vocab.position")
    sentences: Mapped[list["Sentence"]] = relationship(order_by="Sentence.position")
    tips: Mapped[list["GuideTip"]] = relationship(order_by="GuideTip.position")


class PathNode(Base):
    __tablename__ = "path_nodes"
    __table_args__ = (
        UniqueConstraint("unit_id", "position"),
        CheckConstraint("kind IN ('lesson','story','listen','chest','trophy')", name="ck_node_kind"),
        CheckConstraint("levels >= 1", name="ck_node_levels"),
    )

    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    unit_id: Mapped[str] = mapped_column(ForeignKey("units.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    kind: Mapped[str] = mapped_column(String(10))
    title: Mapped[str] = mapped_column(String(120))
    levels: Mapped[int] = mapped_column(Integer)

    unit: Mapped[Unit] = relationship(back_populates="nodes")


class Vocab(Base):
    __tablename__ = "vocab"
    __table_args__ = (UniqueConstraint("unit_id", "position"),)

    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    unit_id: Mapped[str] = mapped_column(ForeignKey("units.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    target: Mapped[str] = mapped_column(String(80))
    english: Mapped[str] = mapped_column(String(80))
    emoji: Mapped[str] = mapped_column(String(16))


class Sentence(Base):
    __tablename__ = "sentences"
    __table_args__ = (UniqueConstraint("unit_id", "position"),)

    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    unit_id: Mapped[str] = mapped_column(ForeignKey("units.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    target: Mapped[str] = mapped_column(String(200))
    english: Mapped[str] = mapped_column(String(200))

    alternatives: Mapped[list["SentenceAlternative"]] = relationship(order_by="SentenceAlternative.position")


class SentenceAlternative(Base):
    """Other accepted translations, in English or the target language."""

    __tablename__ = "sentence_alternatives"
    __table_args__ = (
        UniqueConstraint("sentence_id", "lang", "position"),
        CheckConstraint("lang IN ('english','target')", name="ck_alt_lang"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    sentence_id: Mapped[str] = mapped_column(ForeignKey("sentences.id"), index=True)
    lang: Mapped[str] = mapped_column(String(8))
    position: Mapped[int] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(String(200))


class GuideTip(Base):
    __tablename__ = "guide_tips"
    __table_args__ = (UniqueConstraint("unit_id", "position"),)

    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    unit_id: Mapped[str] = mapped_column(ForeignKey("units.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(Text)


class CourseSound(Base):
    __tablename__ = "course_sounds"
    __table_args__ = (UniqueConstraint("course_id", "position"),)

    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    course_id: Mapped[str] = mapped_column(ForeignKey("courses.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    symbol: Mapped[str] = mapped_column(String(8))
    example: Mapped[str] = mapped_column(String(40))
    english: Mapped[str] = mapped_column(String(40))
