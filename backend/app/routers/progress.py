from fastapi import APIRouter

from app.core.exceptions import forbidden
from app.models import Enrollment
from app.routers.deps import DB, Learner
from app.schemas.user import CourseProgressOut, LearningPathOut
from app.services import course_service, progress_service

router = APIRouter(prefix="/me", tags=["progress"])


def _load(db, user, course_id):
    course = course_service.get_course(db, course_id)
    if not db.get(Enrollment, (user.id, course_id)):
        raise forbidden("NOT_ENROLLED", "Enroll in this course first")
    return course, progress_service.load_progress(db, user.id, course)


@router.get("/progress/{course_id}", response_model=CourseProgressOut)
def get_progress(course_id: str, db: DB, user: Learner):
    course, p = _load(db, user, course_id)
    return {
        "levels": p.levels, "claimed_chests": sorted(p.claimed), "status": progress_service.path_status(course, p),
        "words_learned": progress_service.words_learned(course, p),
        "units_completed": sum(1 for u in course.units if progress_service.unit_complete(u, p)),
    }


@router.get("/learning-path/{course_id}", response_model=LearningPathOut)
def learning_path(course_id: str, db: DB, user: Learner):
    course, p = _load(db, user, course_id)
    status = progress_service.path_status(course, p)
    nodes = [
        {"id": n.id, "unit_id": u.id, "kind": n.kind, "title": n.title, "levels": n.levels,
         "levels_completed": p.levels.get(n.id, 0), "status": status[n.id]}
        for u in course.units for n in u.nodes
    ]
    current = next((n["id"] for n in nodes if n["status"] == "active" and n["kind"] != "chest"), None)
    return {"course_id": course.id, "current_node_id": current, "nodes": nodes}
