"""Baseline: the schema exactly as Base.metadata.create_all() built it in production.

Production already has these tables, so migrate.py *stamps* this revision there
(it records it without running it). On a fresh database it creates everything.

Revision ID: 0001_baseline
Revises:
Create Date: 2026-11-30
"""
from alembic import op
import sqlalchemy as sa

revision = "0001_baseline"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "exercises",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False, unique=True),
        sa.Column("category", sa.String()),
        sa.Column("increment", sa.Float()),
    )
    op.create_table(
        "templates",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False, unique=True),
    )
    op.create_table(
        "sessions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("date", sa.DateTime()),
        sa.Column("template_id", sa.Integer(), sa.ForeignKey("templates.id"), nullable=False),
    )
    op.create_table(
        "sets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("session_id", sa.Integer(), sa.ForeignKey("sessions.id")),
        sa.Column("exercise_id", sa.Integer(), sa.ForeignKey("exercises.id")),
        sa.Column("weight", sa.Float(), nullable=False),
        sa.Column("reps", sa.Integer(), nullable=False),
        sa.Column("is_pr", sa.Boolean()),
        sa.Column("set_number", sa.Integer(), nullable=False),
    )
    op.create_table(
        "template_exercises",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("template_id", sa.Integer(), sa.ForeignKey("templates.id")),
        sa.Column("exercise_id", sa.Integer(), sa.ForeignKey("exercises.id")),
    )


def downgrade():
    for table in ("template_exercises", "sets", "sessions", "templates", "exercises"):
        op.drop_table(table)
