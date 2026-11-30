"""Add `archived` to exercises and templates (hide without losing history).

Additive only: every existing row gets archived = false via the server default,
so nothing currently in the database changes meaning.

Revision ID: 0002_archived
Revises: 0001_baseline
Create Date: 2026-11-30
"""
from alembic import op
import sqlalchemy as sa

revision = "0002_archived"
down_revision = "0001_baseline"
branch_labels = None
depends_on = None


def upgrade():
    # Plain ALTER TABLE ... ADD COLUMN on both Postgres and SQLite (no table rebuild).
    for table in ("exercises", "templates"):
        op.add_column(table, sa.Column("archived", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    for table in ("exercises", "templates"):
        with op.batch_alter_table(table) as batch:
            batch.drop_column("archived")
