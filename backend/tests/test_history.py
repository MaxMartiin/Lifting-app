"""Tests for GET /exercises/{id}/history (the progress graph).

Run from the repo root in PowerShell:
    venv\\Scripts\\pip install -r backend\\requirements-dev.txt
    venv\\Scripts\\python -m pytest backend\\tests -q

They use a temporary SQLite file (see conftest.py), never the real database.
"""
from datetime import datetime

from fastapi.testclient import TestClient

from database import SessionLocal, Session as WorkoutSession
from main import app

client = TestClient(app)


def months_ago(n, day=10):
    """A datetime on `day` of the month n months before this one."""
    now = datetime.utcnow()
    year, month = now.year, now.month - n
    while month <= 0:
        month += 12
        year -= 1
    return datetime(year, month, day, 12, 0)


def make_exercise(name):
    exercise_id = client.post("/exercises", json={"name": name, "category": "Push", "increment": 5}).json()["exercise_ID"]
    template_id = client.post("/templates", json={"name": f"{name} day", "exercise_ids": [exercise_id]}).json()["template_ID"]
    return exercise_id, template_id


def session_on(template_id, when):
    session_id = client.post("/sessions", json={"template_id": template_id}).json()["session_id"]
    db = SessionLocal()
    db.query(WorkoutSession).filter(WorkoutSession.id == session_id).update({"date": when})
    db.commit()
    db.close()
    return session_id


def log(session_id, exercise_id, weight, reps):
    r = client.post("/sets", json={"session_id": session_id, "exercise_id": exercise_id, "weight": weight, "reps": reps})
    assert r.status_code == 200, r.text


def history(exercise_id, **params):
    return client.get(f"/exercises/{exercise_id}/history", params=params)


def test_one_point_per_month_with_the_best_set_sorted_oldest_first():
    ex, tpl = make_exercise("Bench A")
    s_old = session_on(tpl, months_ago(3))
    log(s_old, ex, 165, 6)
    log(s_old, ex, 170, 4)          # heaviest that month
    s_now = session_on(tpl, months_ago(0, day=1))
    log(s_now, ex, 185, 5)
    log(s_now, ex, 185, 8)          # same weight, more reps -> wins
    log(s_now, ex, 180, 10)

    r = history(ex)
    assert r.status_code == 200
    body = r.json()
    assert body["name"] == "Bench A"
    points = body["points"]
    assert [p["month"] for p in points] == [months_ago(3).strftime("%Y-%m"), months_ago(0).strftime("%Y-%m")]
    assert (points[0]["best_weight"], points[0]["reps"]) == (170, 4)
    assert (points[1]["best_weight"], points[1]["reps"]) == (185, 8)
    assert points[0]["date"] == months_ago(3).date().isoformat()


def test_tie_on_weight_and_reps_keeps_the_later_date():
    ex, tpl = make_exercise("Bench B")
    early = session_on(tpl, months_ago(1, day=3))
    late = session_on(tpl, months_ago(1, day=20))
    log(early, ex, 200, 5)
    log(late, ex, 200, 5)
    (point,) = history(ex).json()["points"]
    assert point["date"] == months_ago(1, day=20).date().isoformat()


def test_months_window_excludes_older_sets():
    ex, tpl = make_exercise("Bench C")
    log(session_on(tpl, months_ago(20)), ex, 300, 1)   # outside a 12-month window
    log(session_on(tpl, months_ago(2)), ex, 150, 8)
    points = history(ex, months=12).json()["points"]
    assert [p["best_weight"] for p in points] == [150]
    assert len(history(ex, months=24).json()["points"]) == 2


def test_other_exercises_do_not_leak_in():
    ex1, tpl1 = make_exercise("Bench D")
    ex2, tpl2 = make_exercise("Squat D")
    log(session_on(tpl1, months_ago(0)), ex1, 100, 8)
    log(session_on(tpl2, months_ago(0)), ex2, 400, 8)
    assert [p["best_weight"] for p in history(ex1).json()["points"]] == [100]


def test_no_sets_gives_empty_points():
    ex, _ = make_exercise("Bench E")
    assert history(ex).json()["points"] == []


def test_unknown_exercise_is_404_and_bad_months_is_422():
    assert history(999999).status_code == 404
    ex, _ = make_exercise("Bench F")
    assert history(ex, months=0).status_code == 422
