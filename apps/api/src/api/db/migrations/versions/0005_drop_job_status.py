"""drop job_status — переход на drop-in архитектуру (Stirling-PDF и др.)

Инструменты больше не выполняются нашим бэкендом, а живут как внешние
self-hosted приложения за reverse proxy. Job-пайплайн (PDF + demo) удалён,
вместе с ним — таблица job_status.

Revision ID: 0005
Revises: 0004
Create Date: 2026-06-06 00:00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_table("job_status")
    sa.Enum(name="job_status_enum").drop(op.get_bind(), checkfirst=True)


def downgrade() -> None:
    # Воссоздаём таблицу в состоянии на head 0004 (вместе с options/result_meta).
    op.create_table(
        "job_status",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(length=64), nullable=False),
        sa.Column(
            "status",
            sa.Enum("pending", "running", "success", "failure", name="job_status_enum"),
            nullable=False,
        ),
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("input_keys", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("result_key", sa.String(length=512), nullable=True),
        sa.Column("error", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column(
            "options",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default="{}",
            nullable=False,
        ),
        sa.Column(
            "result_meta",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default="{}",
            nullable=False,
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
