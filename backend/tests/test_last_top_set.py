"""Tests for `last_top_set` in GET /templates/{id}/workout (the "Last time" line).

Run from the repo root in PowerShell:
    venv\\Scripts\\python -m pytest backend\\tests -q

They use a temporary SQLite file (see conftest.py), never the real database.
"""
from datetime import datetime, timedelta

from fastapi.testclient import TestClient

from database import SessionLocal, Session as WorkoutSession
from main import app

client = TestClient(app)


def make_exercise(name):
    exercise_id = client.post("/exercises", json={"name": name, "category": "Push", "increment": 5}).json()["exercise_ID"]
    template_id = client.post("/templates", json={"name": f"{name} day", "exercise_ids": [exercise_id]}).json()["template_ID"]
    return exercise_id, template_id


def session_on(template_id, when=None):
    session_id = client.post("/sessions", json={"template_id": template_id}).json()["session_id"]
    if when is not None:
        db = SessionLocal()
        db.query(WorkoutSession).filter(WorkoutSession.id == session_id).update({"date": when})
        db.commit()
        db.close()
    return session_id


def log(session_id, exercise_id, weight, reps):
    r = client.post("/sets", json={"session_id": session_id, "exercise_id": exercise_id, "weight": weight, "reps": reps})
    assert r.status_code == 200, r.text


def last_top_set(template_id, session_id, exercise_id):
    r = client.get(f"/templates/{template_id}/workout", params={"session_id": session_id})
    assert r.status_code == 200, r.text
    (ex,) = [e for e in r.json()["exercises"] if e["exercise_id"] == exercise_id]
    assert "recommendation" in ex  # existing field still there
    return ex["last_top_set"]


def days_ago(n):
    return datetime.utcnow() - timedelta(days=n)


def test_none_when_lift_never_done():
    ex, tpl = make_exercise("Top A")
    today = session_on(tpl)
    assert last_top_set(tpl, today, ex) is None


def test_heaviest_set_from_the_most_recent_previous_session():
    ex, tpl = make_exercise("Top B")
    older = session_on(tpl, days_ago(10))
    log(older, ex, 225, 5)              # heavier, but an older session
    last = session_on(tpl, days_ago(3))
    log(last, ex, 175, 8)
    log(last, ex, 185, 6)               # top set of the last session
    log(last, ex, 180, 7)
    today = session_on(tpl)
    top = last_top_set(tpl, today, ex)
    assert (top["weight"], top["reps"]) == (185, 6)
    assert top["date"].startswith(days_ago(3).date().isoformat())


def test_tie_on_weight_goes_to_more_reps():
    ex, tpl = make_exercise("Top C")
    last = session_on(tpl, days_ago(2))
    log(last, ex, 135, 5)
    log(last, ex, 135, 7)
    log(last, ex, 135, 6)
    today = session_on(tpl)
    top = last_top_set(tpl, today, ex)
    assert (top["weight"], top["reps"]) == (135, 7)


def test_ignores_sets_logged_today():
    ex, tpl = make_exercise("Top D")
    last = session_on(tpl, days_ago(4))
    log(last, ex, 100, 8)
    today = session_on(tpl)
    log(today, ex, 150, 8)              # today's set must not count
    top = last_top_set(tpl, today, ex)
    assert (top["weight"], top["reps"]) == (100, 8)


def test_skips_sessions_without_this_lift():
    ex, tpl = make_exercise("Top E")
    other_ex, _ = make_exercise("Top E other")
    client.put(f"/templates/{tpl}", json={"name": "Top E day", "exercise_ids": [ex, other_ex]})
    had_it = session_on(tpl, days_ago(6))
    log(had_it, ex, 95, 6)
    skipped = session_on(tpl, days_ago(2))
    log(skipped, other_ex, 50, 8)       # newer session, but not this lift
    today = session_on(tpl)
    top = last_top_set(tpl, today, ex)
    assert (top["weight"], top["reps"]) == (95, 6)
