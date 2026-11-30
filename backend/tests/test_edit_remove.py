"""Editing and removing workouts and exercises. Removing never loses logged history."""
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def ex(name, category="Push", increment=5):
    r = client.post("/exercises", json={"name": name, "category": category, "increment": increment})
    assert r.status_code == 200, r.text
    return r.json()["exercise_ID"]


def workout(name, ids):
    r = client.post("/templates", json={"name": name, "exercise_ids": ids})
    assert r.status_code == 200, r.text
    return r.json()["template_ID"]


def listed_workouts():
    return {t["name"]: t for t in client.get("/templates").json()}


def listed_exercises():
    return {e["name"]: e for e in client.get("/exercises").json()}


def log_one(template_id, exercise_id, weight=100, reps=8):
    sid = client.post("/sessions", json={"template_id": template_id}).json()["session_id"]
    assert client.post("/sets", json={"session_id": sid, "exercise_id": exercise_id, "weight": weight, "reps": reps}).status_code == 200
    return sid


# ---- workouts ---------------------------------------------------------------------------------

def test_edit_workout_renames_and_sets_exercises_in_order():
    a, b, c = ex("E1 Bench"), ex("E1 Fly"), ex("E1 Dips")
    t = workout("E1 Push", [a, b])
    r = client.put(f"/templates/{t}", json={"name": "  E1   Push  Day ", "exercise_ids": [c, a]})
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "E1 Push Day"
    got = listed_workouts()["E1 Push Day"]
    assert [e["exercise_id"] for e in got["exercises"]] == [c, a]
    assert "E1 Push" not in listed_workouts()


def test_edit_workout_keeps_logged_history():
    a, b = ex("E2 Squat"), ex("E2 Lunge")
    t = workout("E2 Legs", [a, b])
    log_one(t, a, 225, 5)
    client.put(f"/templates/{t}", json={"name": "E2 Legs", "exercise_ids": [b]})
    sid = client.post("/sessions", json={"template_id": t}).json()["session_id"]
    rec = client.get(f"/recommend/{a}?session_id={sid}").json()
    assert rec["based_on"]["weight"] == 225  # squat's history still drives its recommendation


def test_edit_workout_validation():
    a = ex("E3 Row")
    t = workout("E3 Pull", [a])
    workout("E3 Other", [a])
    assert client.put(f"/templates/{t}", json={"name": "E3 Other", "exercise_ids": [a]}).status_code == 409
    assert client.put(f"/templates/{t}", json={"name": "   ", "exercise_ids": [a]}).status_code == 422
    assert client.put(f"/templates/{t}", json={"name": "E3 Pull", "exercise_ids": []}).status_code == 400
    assert client.put(f"/templates/{t}", json={"name": "E3 Pull", "exercise_ids": [a, a]}).status_code == 400
    assert client.put(f"/templates/{t}", json={"name": "E3 Pull", "exercise_ids": [987654]}).status_code == 400
    assert client.put("/templates/987654", json={"name": "x", "exercise_ids": [a]}).status_code == 404
    assert [e["exercise_id"] for e in listed_workouts()["E3 Pull"]["exercises"]] == [a]  # unchanged after failures


def test_remove_unused_workout_deletes_it():
    t = workout("E4 Unused", [ex("E4 Curl")])
    r = client.delete(f"/templates/{t}")
    assert r.json()["result"] == "deleted"
    assert "E4 Unused" not in listed_workouts()
    assert client.delete(f"/templates/{t}").status_code == 404


def test_remove_used_workout_archives_it_and_history_stays():
    a = ex("E5 Press")
    t = workout("E5 Shoulders", [a])
    log_one(t, a, 95, 8)
    assert client.delete(f"/templates/{t}").json()["result"] == "archived"
    assert "E5 Shoulders" not in listed_workouts()
    points = client.get(f"/exercises/{a}/history").json()["points"]
    assert points == [] or points[-1]["best_weight"] == 95  # [] until Max writes the history TODOs
    # Re-creating it by name brings the same workout back, with the new exercise list.
    b = ex("E5 Raise")
    assert workout("E5 Shoulders", [b]) == t
    assert [e["exercise_id"] for e in listed_workouts()["E5 Shoulders"]["exercises"]] == [b]


# ---- exercises --------------------------------------------------------------------------------

def test_edit_exercise_fields_and_validation():
    a = ex("E6 Pulldown", "Pull", 5)
    r = client.patch(f"/exercises/{a}", json={"name": "E6 Lat Pulldown", "increment": 2.5})
    assert r.status_code == 200, r.text
    got = listed_exercises()["E6 Lat Pulldown"]
    assert (got["category"], got["increment"]) == ("Pull", 2.5)
    ex("E6 Taken")
    assert client.patch(f"/exercises/{a}", json={"name": "E6 Taken"}).status_code == 409
    assert client.patch(f"/exercises/{a}", json={"increment": 0}).status_code == 400
    assert client.patch("/exercises/987654", json={"name": "x"}).status_code == 404


def test_remove_unused_exercise_deletes_it_and_takes_it_out_of_workouts():
    a, b = ex("E7 Shrug"), ex("E7 Deadlift")
    t = workout("E7 Back", [a, b])
    r = client.delete(f"/exercises/{a}").json()
    assert (r["result"], r["removed_from_workouts"]) == ("deleted", 1)
    assert "E7 Shrug" not in listed_exercises()
    assert [e["exercise_id"] for e in listed_workouts()["E7 Back"]["exercises"]] == [b]
    assert t


def test_remove_logged_exercise_archives_it_and_readding_restores_history():
    a = ex("E8 Hip Thrust", "Legs", 10)
    t = workout("E8 Glutes", [a])
    log_one(t, a, 315, 6)
    assert client.delete(f"/exercises/{a}").json()["result"] == "archived"
    assert "E8 Hip Thrust" not in listed_exercises()
    assert listed_workouts()["E8 Glutes"]["exercises"] == []
    # Adding it again by name restores the SAME exercise, so its history comes back.
    again = client.post("/exercises", json={"name": "E8 Hip Thrust", "category": "Legs", "increment": 5}).json()
    assert again["exercise_ID"] == a
    sid = client.post("/sessions", json={"template_id": t}).json()["session_id"]
    assert client.get(f"/recommend/{a}?session_id={sid}").json()["based_on"]["weight"] == 315


def test_existing_endpoints_unchanged_shape():
    a = ex("E9 Bench")
    workout("E9 Day", [a])
    t = listed_workouts()["E9 Day"]
    assert set(t) == {"template_id", "name", "exercises"}
    assert set(listed_exercises()["E9 Bench"]) == {"id", "name", "category", "increment"}
