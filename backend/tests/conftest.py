# Points the app at a throwaway SQLite file BEFORE it is imported,
# so the tests can never touch the real Postgres database.
import os
import pathlib
import sys
import tempfile

_db = pathlib.Path(tempfile.gettempdir()) / "lifting_test.db"
if _db.exists():
    _db.unlink()
os.environ["DATABASE_URL"] = "sqlite:///" + _db.as_posix()

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))  # backend/
