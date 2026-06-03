"""analytics tables: event_logs + error_logs

Revision ID: 0002
Revises: 0001
Create Date: 2026-06-03 00:00:00

Схема event_logs подготовлена под партиционирование по месяцам (составной PK
(id, created_at)). Сейчас создаём обычную таблицу — при реальном объёме (Phase 8)
её можно пересоздать как PARTITION BY RANGE (created_at) + Celery beat для будущих
партиций, без изменения ORM-модели.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "event_logs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("session_id", sa.Uuid(), nullable=False),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("tool_slug", sa.String(length=128), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column("success", sa.Boolean(), nullable=True),
        sa.Column("user_agent", sa.Text(), nullable=True),
        sa.Column("platform", sa.String(length=16), nullable=True),
        sa.Column("request_id", sa.Uuid(), nullable=True),
        # Составной PK под будущее партиционирование по created_at.
        sa.PrimaryKeyConstraint("id", "created_at"),
    )
    op.create_index(
        "idx_event_logs_type_created", "event_logs", ["event_type", sa.text("created_at DESC")]
    )
    op.create_index(
        "idx_event_logs_tool_created", "event_logs", ["tool_slug", sa.text("created_at DESC")]
    )
    op.create_index("idx_event_logs_session", "event_logs", ["session_id"])
    op.create_index("idx_event_logs_user", "event_logs", ["user_id", sa.text("created_at DESC")])

    op.create_table(
        "error_logs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("fingerprint", sa.String(length=64), nullable=False),
        sa.Column("source", sa.String(length=16), nullable=False),
        sa.Column("level", sa.String(length=16), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("stack", sa.Text(), nullable=True),
        sa.Column("context", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("count", sa.Integer(), server_default="1", nullable=False),
        sa.Column(
            "first_seen", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "last_seen", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("resolved_by", sa.Uuid(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("fingerprint"),
    )
    op.create_index(
        "idx_error_logs_unresolved",
        "error_logs",
        [sa.text("last_seen DESC")],
        postgresql_where=sa.text("resolved_at IS NULL"),
    )
    op.create_index("idx_error_logs_source", "error_logs", ["source", sa.text("last_seen DESC")])


def downgrade() -> None:
    op.drop_table("error_logs")
    op.drop_table("event_logs")
