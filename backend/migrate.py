"""Brings the database schema up to date. Runs on every deploy, before the app starts (see Procfile).

Production's tables were originally made by Base.metadata.create_all(), with no Alembic
history. If we find those tables but no `alembic_version` table, the database already
matches the baseline revision, so we *stamp* it (record it, no DDL) and then upgrade.
Every later deploy is a normal `alembic upgrade head`.

Locally (PowerShell, from backend/):  ..\\venv\\Scripts\\python migrate.py
"""
import os

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from database import engine

BASELINE = "0001_baseline"
HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    config = Config(os.path.join(HERE, "alembic.ini"))
    tables = set(inspect(engine).get_table_names())

    if "alembic_version" not in tables and "exercises" in tables:
        print(f"migrate: existing pre-Alembic database found; stamping {BASELINE} (no schema change)")
        command.stamp(config, BASELINE)

    command.upgrade(config, "head")
    print("migrate: schema is up to date")


if __name__ == "__main__":
    main()
