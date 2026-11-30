"""migrate.py on a database built the OLD way (create_all, no Alembic) — i.e. production today.
It must stamp the baseline without touching data, add `archived`, and keep every row."""
import pathlib
import subprocess
import sys
import tempfile

BACKEND = pathlib.Path(__file__).resolve().parents[1]

OLD_SCHEMA_AND_DATA = """
import sqlalchemy as sa
e = sa.create_engine(URL)
with e.begin() as c:
    c.exec_driver_sql("CREATE TABLE exercises (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL UNIQUE, category VARCHAR, increment FLOAT)")
    c.exec_driver_sql("CREATE TABLE templates (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL UNIQUE)")
    c.exec_driver_sql("CREATE TABLE sessions (id INTEGER PRIMARY KEY, date DATETIME, template_id INTEGER NOT NULL REFERENCES templates(id))")
    c.exec_driver_sql("CREATE TABLE sets (id INTEGER PRIMARY KEY, session_id INTEGER REFERENCES sessions(id), exercise_id INTEGER REFERENCES exercises(id), weight FLOAT NOT NULL, reps INTEGER NOT NULL, is_pr BOOLEAN, set_number INTEGER NOT NULL)")
    c.exec_driver_sql("CREATE TABLE template_exercises (id INTEGER PRIMARY KEY, template_id INTEGER REFERENCES templates(id), exercise_id INTEGER REFERENCES exercises(id))")
    c.exec_driver_sql("INSERT INTO exercises VALUES (1, 'Bench', 'Push', 5)")
    c.exec_driver_sql("INSERT INTO templates VALUES (1, 'Push')")
    c.exec_driver_sql("INSERT INTO template_exercises VALUES (1, 1, 1)")
    c.exec_driver_sql("INSERT INTO sessions VALUES (1, '2026-11-01 10:00:00', 1)")
    c.exec_driver_sql("INSERT INTO sets VALUES (1, 1, 1, 185, 8, 1, 1)")
"""

CHECK = """
import sqlalchemy as sa
e = sa.create_engine(URL)
with e.connect() as c:
    print(c.exec_driver_sql("SELECT version_num FROM alembic_version").scalar())
    print(c.exec_driver_sql("SELECT name, archived FROM exercises").all())
    print(c.exec_driver_sql("SELECT name, archived FROM templates").all())
    print(c.exec_driver_sql("SELECT weight, reps FROM sets").all())
"""


def run(code, url, cwd=None):
    env_code = f"URL = {url!r}\n" + code
    return subprocess.run([sys.executable, "-c", env_code], capture_output=True, text=True, cwd=cwd, check=True).stdout


def test_existing_pre_alembic_database_is_stamped_and_upgraded_without_data_loss():
    db = pathlib.Path(tempfile.gettempdir()) / "lifting_migrate_test.db"
    if db.exists():
        db.unlink()
    url = "sqlite:///" + db.as_posix()
    run(OLD_SCHEMA_AND_DATA, url)

    import os
    env = {**os.environ, "DATABASE_URL": url}
    out = subprocess.run([sys.executable, "migrate.py"], cwd=BACKEND, env=env, capture_output=True, text=True)
    assert out.returncode == 0, out.stderr
    assert "stamping 0001_baseline" in out.stdout

    lines = run(CHECK, url).splitlines()
    assert lines[0] == "0002_archived"
    assert lines[1] == "[('Bench', 0)]"
    assert lines[2] == "[('Push', 0)]"
    assert lines[3] == "[(185.0, 8)]"

    # Running it again (every deploy) is a no-op.
    again = subprocess.run([sys.executable, "migrate.py"], cwd=BACKEND, env=env, capture_output=True, text=True)
    assert again.returncode == 0 and "stamping" not in again.stdout
