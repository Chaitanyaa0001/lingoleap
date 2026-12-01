from fastapi import APIRouter

from app.routers.deps import DB
from app.schemas.course import CourseOut, CourseSummary
from app.services import course_service

router = APIRouter(prefix="/courses", tags=["courses"])


def course_dict(c) -> dict:
    return {
        "id": c.id, "language": c.language, "tts_lang": c.tts_lang, "learners": c.learners,
        "sounds": [{"symbol": s.symbol, "example": s.example, "english": s.english} for s in c.sounds],
        "units": [
            {
                "id": u.id, "course_id": u.course_id, "section": u.section, "number": u.number, "title": u.title,
                "description": u.description, "color": u.color,
                "vocab": [{"target": v.target, "english": v.english, "emoji": v.emoji} for v in u.vocab],
                "sentences": [
                    {
                        "target": s.target, "english": s.english,
                        "alt_english": [a.text for a in s.alternatives if a.lang == "english"],
                        "alt_target": [a.text for a in s.alternatives if a.lang == "target"],
                    }
                    for s in u.sentences
                ],
                "tips": [{"title": t.title, "body": t.body} for t in u.tips],
                "nodes": [{"id": n.id, "kind": n.kind, "title": n.title, "levels": n.levels} for n in u.nodes],
            }
            for u in c.units
        ],
    }


@router.get("", response_model=list[CourseOut] | list[CourseSummary])
def list_courses(db: DB, detail: bool = False):
    """All courses. `?detail=true` includes the full content (the app loads it in one request)."""
    courses = course_service.list_courses(db)
    if detail:
        return [CourseOut.model_validate(course_dict(c)) for c in courses]
    return [
        CourseSummary(id=c.id, language=c.language, tts_lang=c.tts_lang, learners=c.learners, unit_count=len(c.units))
        for c in courses
    ]


@router.get("/{course_id}", response_model=CourseOut)
def get_course(course_id: str, db: DB):
    return CourseOut.model_validate(course_dict(course_service.get_course(db, course_id)))
