from datetime import datetime
from fastapi import APIRouter, HTTPException, Query
from sqlalchemy.orm import Session
from database import SessionLocal, Exercise, Set, Session as WorkoutSession, Template, TemplateExercise
from pydantic import BaseModel

router = APIRouter()
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

class LogSetRequest(BaseModel):
    session_id: int
    exercise_id: int
    weight: float
    reps: int

class CreateExcersizeRequest(BaseModel):
    name: str
    category: str
    increment: float = 5

class CreateTemplateRequest(BaseModel):
    name: str
    exercise_ids: list[int]

class CreateSessionRequest(BaseModel):
    template_id: int

@router.post("/sessions")
def create_session(req: CreateSessionRequest):
    db = SessionLocal()
    try:
        # TODO: verify the template actually exists (look up by id)
        template = db.query(Template).filter(Template.id == req.template_id).first()
        if not template:
            raise HTTPException(status_code=404, detail="Template not found")

        # TODO: create a new WorkoutSession with template_id set
        workout_session = WorkoutSession(template_id=req.template_id)
        # TODO: add, commit, refresh
        db.add(workout_session)
        db.commit()
        db.refresh(workout_session)

        # TODO: return the new session's id
        return {"session_id": workout_session.id}
    finally:
        db.close()


@router.post("/templates")
def create_template(req: CreateTemplateRequest):
    db = SessionLocal()
    try:
        # Re-creating a workout that was removed (archived) brings the same one back, history intact.
        template = db.query(Template).filter(Template.name == req.name, Template.archived.is_(True)).first()
        if template:
            template.archived = False
            db.query(TemplateExercise).filter(TemplateExercise.template_id == template.id).delete()
        else:
            template = Template(name=req.name)
            db.add(template)
        db.flush() # writes to DB and assigns the ID, but doesn't make it PERMANENT yet

        for exercise_id in req.exercise_ids:
            template_exercise = TemplateExercise(template_id=template.id, exercise_id=exercise_id)
            db.add(template_exercise)

        db.commit()
        db.refresh(template)
        return {"template_ID": template.id, "name": template.name}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        db.close()


@router.post("/exercises")
def create_exercise(req: CreateExcersizeRequest):
    db = SessionLocal()
    try:
        # Re-adding an exercise that was removed (archived) brings the same one back, history intact.
        exercise = db.query(Exercise).filter(Exercise.name == req.name, Exercise.archived.is_(True)).first()
        if exercise:
            exercise.archived = False
            exercise.category = req.category
            exercise.increment = req.increment
        else:
            exercise = Exercise(name=req.name, category=req.category, increment=req.increment)
            db.add(exercise)
        db.commit()
        db.refresh(exercise)
        return {"exercise_ID": exercise.id, "name": exercise.name}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        db.close()

@router.post("/sets")
def log_set(req: LogSetRequest):
    db = SessionLocal()
    try:
        # Check if this weight is a PR for this exercise
        best = db.query(Set)\
            .filter(Set.exercise_id == req.exercise_id)\
            .order_by(Set.weight.desc())\
            .first()
        is_pr = best is None or req.weight > best.weight

        #check how many sets have been logged for this exercise in this session
        set_count = db.query(Set).filter(Set.session_id == req.session_id, Set.exercise_id == req.exercise_id).count()

        # Log the set
        new_set = Set(
            session_id=req.session_id,
            exercise_id=req.exercise_id,
            weight=req.weight,
            reps=req.reps,
            is_pr=is_pr,
            set_number=set_count + 1
        )
        db.add(new_set)
        db.commit()
        db.refresh(new_set)
        return {
            "id": new_set.id,
            "weight": new_set.weight,
            "reps": new_set.reps,
            "is_pr": new_set.is_pr,
            "set_number": new_set.set_number
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        db.close()

@router.delete("/sets/{set_id}")
def delete_set(set_id: int):
    """Remove a mistakenly logged set, then renumber the rest of that exercise's sets
    in the session (1, 2, 3, ...) so set_number stays gap-free. get_recommendation relies
    on set_number: the highest set_number mid-session, and set_number == 1 for the next session."""
    db = SessionLocal()
    try:
        target = db.query(Set).filter(Set.id == set_id).first()
        if not target:
            raise HTTPException(status_code=404, detail="Set not found")

        session_id, exercise_id = target.session_id, target.exercise_id
        db.delete(target)
        db.flush()

        remaining = db.query(Set)\
            .filter(Set.session_id == session_id, Set.exercise_id == exercise_id)\
            .order_by(Set.set_number, Set.id)\
            .all()
        for number, s in enumerate(remaining, start=1):
            s.set_number = number

        db.commit()
        return {"deleted": set_id, "remaining_sets": len(remaining)}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        db.close()

@router.get("/templates/{template_id}/workout")
def get_template_workout(template_id: int, session_id: int):
    db = SessionLocal()
    try:
        template = db.query(Template).filter(Template.id == template_id).first()
        if not template:
            raise HTTPException(status_code=404, detail="Template not found")

        template_exercises = db.query(TemplateExercise).filter(
            TemplateExercise.template_id == template_id
        ).order_by(TemplateExercise.id).all()

        exercise_results = []
        for te in template_exercises:
            exercise = db.query(Exercise).filter(Exercise.id == te.exercise_id).first()
            recommendation = get_recommendation(te.exercise_id, session_id)
            exercise_results.append({
                "exercise_id": te.exercise_id,
                "name": exercise.name if exercise else "Unknown",
                "recommendation": recommendation,
                "last_top_set": _last_top_set(db, te.exercise_id, session_id),
            })

        return {
            "template_id": template.id,
            "template_name": template.name,
            "exercises": exercise_results
        }
    finally:
        db.close()

def _last_top_set(db, exercise_id: int, current_session_id: int):
    """The top set for this lift from the most recent OTHER session that has sets for it.

    Top set = heaviest weight, then most reps, then the earliest set (lowest set_number).
    Returns {weight, reps, date} or None if the lift has never been done before.
    """
    last_session = (
        db.query(WorkoutSession)
        .join(Set, Set.session_id == WorkoutSession.id)
        .filter(Set.exercise_id == exercise_id, WorkoutSession.id != current_session_id)
        .order_by(WorkoutSession.date.desc(), WorkoutSession.id.desc())
        .first()
    )
    if last_session is None:
        return None

    sets = db.query(Set).filter(Set.session_id == last_session.id, Set.exercise_id == exercise_id).all()
    top = max(sets, key=lambda s: (s.weight, s.reps, -s.set_number))
    return {
        "weight": top.weight,
        "reps": top.reps,
        "date": last_session.date.isoformat() if last_session.date else None,
    }

@router.get("/recommend/{exercise_id}")
def get_recommendation(exercise_id: int, session_id: int):
    db = SessionLocal()
    try:
        # TODO 1: check if any sets exist for this exercise in THIS session already
        # (mid-session case)
        sets_today = db.query(Set).filter(Set.session_id == session_id, Set.exercise_id == exercise_id).all()

        if sets_today:
            basis_set = max(sets_today, key=lambda s: s.set_number)  # use the set with the highest set_number
        else:
            # TODO 2: new session case — find the most recent OTHER session
            # that has a set_number == 1 for this exercise, and use that set
            basis_sets = db.query(Set).filter(Set.exercise_id == exercise_id, Set.set_number == 1).all()
            if not basis_sets:
                return {"weight": None, "note": "No history yet — start light!"}
            basis_set = max(basis_sets, key= lambda s: s.id)

        # TODO 3: apply the reps rule to basis_set.weight and basis_set.reps
        exercise = db.query(Exercise).filter(Exercise.id == exercise_id).first()

        if basis_set.reps >= 8:
            next_weight = basis_set.weight + exercise.increment
        elif basis_set.reps >= 5:
            next_weight = basis_set.weight
        else:
            next_weight = basis_set.weight - exercise.increment

        return {
            "recommended_weight": next_weight,
            "based_on": {"weight": basis_set.weight, "reps": basis_set.reps, "set_number": basis_set.set_number},
        }
    finally:
        db.close()

@router.get("/templates")
def get_templates():
    db = SessionLocal()
    try:
        templates = db.query(Template).filter(Template.archived.is_(False)).order_by(Template.id).all()
        result = []

        for template in templates:
            # TODO: find all template_exercises rows where template_id matches this template's id
                template_exercises = db.query(TemplateExercise)\
                    .filter(TemplateExercise.template_id == template.id)\
                    .order_by(TemplateExercise.id).all()
                template_exercise_list = []
                for te in template_exercises:
                    exercise = db.query(Exercise).filter(Exercise.id == te.exercise_id).first()
                    template_exercise_list.append({"exercise_id": exercise.id, "name": exercise.name})
                result.append({"template_id": template.id, "name": template.name, "exercises": template_exercise_list})
        return result
    finally:
        db.close()

@router.get("/exercises")
def get_exercises():
    db = SessionLocal()
    try:
        exercises = db.query(Exercise).filter(Exercise.archived.is_(False)).order_by(Exercise.id).all()
        return [
            {"id": ex.id, "name": ex.name, "category": ex.category, "increment": ex.increment}
            for ex in exercises
        ]
    finally:
        db.close()


def _start_of_month_n_months_ago(months: int) -> datetime:
    """First day (00:00) of the month `months - 1` months before this one.
    months=1 -> start of this month; months=12 -> this month plus the 11 before it."""
    now = datetime.utcnow()
    year, month = now.year, now.month - (months - 1)
    while month <= 0:
        month += 12
        year -= 1
    return datetime(year, month, 1)


@router.get("/exercises/{exercise_id}/history")
def get_exercise_history(exercise_id: int, months: int = Query(12, ge=1, le=60)):
    """Month-by-month best set for one lift, for the progress graph on the lift detail page.

    Response (points sorted oldest -> newest, one per month that has sets):
        {"exercise_id": 1, "name": "Bench Press", "months": 12,
         "points": [{"month": "2026-08", "best_weight": 185.0, "reps": 8, "date": "2026-08-14"}, ...]}

    "Best" set in a month = heaviest weight; tie -> more reps; still tied -> the later date.
    Tests: backend/tests/test_history.py (see the README section there for how to run them).
    """
    db = SessionLocal()
    try:
        exercise = db.query(Exercise).filter(Exercise.id == exercise_id).first()
        if not exercise:
            raise HTTPException(status_code=404, detail="Exercise not found")

        since = _start_of_month_n_months_ago(months)

        # 1. Every set for this lift, paired with its session's date (a set has no date of its own),
        #    only from sessions inside the window.
        rows = db.query(Set, WorkoutSession.date)\
            .join(WorkoutSession, Set.session_id == WorkoutSession.id)\
            .filter(Set.exercise_id == exercise_id, WorkoutSession.date >= since)\
            .all()

        # 2. Best set per month. Tuples compare left to right, so (weight, reps, date) means:
        #    heavier wins; same weight -> more reps wins; still tied -> the later date wins.
        best_by_month = {}  # "2026-08" -> (weight, reps, session_date)
        for s, session_date in rows:
            month = session_date.strftime("%Y-%m")
            candidate = (s.weight, s.reps, session_date)
            if month not in best_by_month or candidate > best_by_month[month]:
                best_by_month[month] = candidate

        # 3. One point per month, oldest first ("YYYY-MM" strings sort chronologically).
        points = [
            {"month": month, "best_weight": weight, "reps": reps, "date": session_date.date().isoformat()}
            for month, (weight, reps, session_date) in sorted(best_by_month.items())
        ]

        return {"exercise_id": exercise.id, "name": exercise.name, "months": months, "points": points}
    finally:
        db.close()

# ---- Editing and removing workouts (templates) and exercises ---------------------------------
# "Remove" never destroys history. If something has logged sets/sessions it is ARCHIVED
# (hidden from lists, history and progress graph kept); if it was never used it is deleted.

class UpdateTemplateRequest(BaseModel):
    name: str
    exercise_ids: list[int]


class UpdateExerciseRequest(BaseModel):
    name: str | None = None
    category: str | None = None
    increment: float | None = None


def _clean_name(name: str) -> str:
    cleaned = " ".join(name.split())
    if not cleaned:
        raise HTTPException(status_code=422, detail="Name can't be empty")
    return cleaned


def _active_template(db, template_id: int) -> Template:
    template = db.query(Template).filter(Template.id == template_id, Template.archived.is_(False)).first()
    if not template:
        raise HTTPException(status_code=404, detail="Workout not found")
    return template


def _active_exercise(db, exercise_id: int) -> Exercise:
    exercise = db.query(Exercise).filter(Exercise.id == exercise_id, Exercise.archived.is_(False)).first()
    if not exercise:
        raise HTTPException(status_code=404, detail="Exercise not found")
    return exercise


@router.put("/templates/{template_id}")
def update_template(template_id: int, req: UpdateTemplateRequest):
    """Rename a workout and set its exercises (in the given order), in one transaction.
    Only template_exercises rows change; sessions and sets are never touched."""
    db = SessionLocal()
    try:
        template = _active_template(db, template_id)
        name = _clean_name(req.name)

        clash = db.query(Template).filter(Template.name == name, Template.id != template_id).first()
        if clash:
            detail = "A removed workout already uses that name" if clash.archived else f'A workout called "{name}" already exists'
            raise HTTPException(status_code=409, detail=detail)

        if not req.exercise_ids:
            raise HTTPException(status_code=400, detail="A workout needs at least one exercise")
        if len(set(req.exercise_ids)) != len(req.exercise_ids):
            raise HTTPException(status_code=400, detail="An exercise can only be in a workout once")
        found = {e.id: e for e in db.query(Exercise).filter(
            Exercise.id.in_(req.exercise_ids), Exercise.archived.is_(False)).all()}
        missing = [i for i in req.exercise_ids if i not in found]
        if missing:
            raise HTTPException(status_code=400, detail=f"Unknown exercise id(s): {missing}")

        template.name = name
        db.query(TemplateExercise).filter(TemplateExercise.template_id == template_id).delete()
        for exercise_id in req.exercise_ids:  # inserted in order, so row id order = display order
            db.add(TemplateExercise(template_id=template_id, exercise_id=exercise_id))
        db.commit()
        return {
            "template_id": template_id,
            "name": name,
            "exercises": [{"exercise_id": i, "name": found[i].name} for i in req.exercise_ids],
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        db.close()


@router.delete("/templates/{template_id}")
def remove_template(template_id: int):
    """Archive a workout that has sessions (keeps their history); delete one that was never used."""
    db = SessionLocal()
    try:
        template = _active_template(db, template_id)
        used = db.query(WorkoutSession.id).filter(WorkoutSession.template_id == template_id).first() is not None
        if used:
            template.archived = True
        else:
            db.query(TemplateExercise).filter(TemplateExercise.template_id == template_id).delete()
            db.delete(template)
        db.commit()
        return {"template_id": template_id, "result": "archived" if used else "deleted"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        db.close()


@router.patch("/exercises/{exercise_id}")
def update_exercise(exercise_id: int, req: UpdateExerciseRequest):
    """Edit an exercise's name, category and/or increment. Its logged sets are unaffected."""
    db = SessionLocal()
    try:
        exercise = _active_exercise(db, exercise_id)
        if req.name is not None:
            name = _clean_name(req.name)
            clash = db.query(Exercise).filter(Exercise.name == name, Exercise.id != exercise_id).first()
            if clash:
                detail = "A removed exercise already uses that name" if clash.archived else f'An exercise called "{name}" already exists'
                raise HTTPException(status_code=409, detail=detail)
            exercise.name = name
        if req.category is not None:
            exercise.category = _clean_name(req.category)
        if req.increment is not None:
            if req.increment <= 0:
                raise HTTPException(status_code=400, detail="Increment must be more than 0")
            exercise.increment = req.increment
        db.commit()
        return {"id": exercise.id, "name": exercise.name, "category": exercise.category, "increment": exercise.increment}
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        db.close()


@router.delete("/exercises/{exercise_id}")
def remove_exercise(exercise_id: int):
    """Take an exercise out of every workout, then archive it if it has logged sets
    (history and progress graph kept) or delete it if it was never logged."""
    db = SessionLocal()
    try:
        exercise = _active_exercise(db, exercise_id)
        removed_from = db.query(TemplateExercise).filter(TemplateExercise.exercise_id == exercise_id).delete()
        logged = db.query(Set.id).filter(Set.exercise_id == exercise_id).first() is not None
        if logged:
            exercise.archived = True
        else:
            db.delete(exercise)
        db.commit()
        return {"exercise_id": exercise_id, "result": "archived" if logged else "deleted", "removed_from_workouts": removed_from}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        db.close()
