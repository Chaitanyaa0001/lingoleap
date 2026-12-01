from typing import Literal

from app.schemas.common import CamelModel


class VocabOut(CamelModel):
    target: str
    english: str
    emoji: str


class SentenceOut(CamelModel):
    target: str
    english: str
    alt_english: list[str] = []
    alt_target: list[str] = []


class TipOut(CamelModel):
    title: str
    body: str


class NodeOut(CamelModel):
    id: str
    kind: Literal["lesson", "story", "listen", "chest", "trophy"]
    title: str
    levels: int


class UnitOut(CamelModel):
    id: str
    course_id: str
    section: int
    number: int
    title: str
    description: str
    color: str
    vocab: list[VocabOut]
    sentences: list[SentenceOut]
    tips: list[TipOut]
    nodes: list[NodeOut]


class SoundOut(CamelModel):
    symbol: str
    example: str
    english: str


class CourseOut(CamelModel):
    id: str
    language: str
    tts_lang: str
    learners: str
    units: list[UnitOut]
    sounds: list[SoundOut]


class CourseSummary(CamelModel):
    id: str
    language: str
    tts_lang: str
    learners: str
    unit_count: int
