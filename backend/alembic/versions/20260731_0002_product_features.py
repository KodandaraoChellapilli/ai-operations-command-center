"""add organization settings and agent runs

Revision ID: 20260731_0002
Revises: 20260730_0001
Create Date: 2026-07-31 10:45:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20260731_0002"
down_revision: Union[str, None] = "20260730_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("organizations", sa.Column("description", sa.String(length=2000), nullable=True))
    op.add_column("organizations", sa.Column("logo_url", sa.String(length=1024), nullable=True))
    op.add_column(
        "organizations",
        sa.Column("subscription_plan", sa.String(length=64), nullable=False, server_default="starter"),
    )
    op.add_column(
        "organizations",
        sa.Column("subscription_status", sa.String(length=64), nullable=False, server_default="active"),
    )
    op.add_column(
        "organizations",
        sa.Column("monthly_token_quota", sa.Integer(), nullable=False, server_default="200000"),
    )

    op.create_table(
        "agent_runs",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("organization_id", sa.BigInteger(), sa.ForeignKey("organizations.id"), nullable=False),
        sa.Column("requested_by_user_id", sa.BigInteger(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("selected_agent", sa.String(length=128), nullable=False),
        sa.Column("response", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=64), nullable=False, server_default="completed"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_agent_runs_id", "agent_runs", ["id"], unique=False)
    op.create_index("ix_agent_runs_organization_id", "agent_runs", ["organization_id"], unique=False)
    op.create_index("ix_agent_runs_requested_by_user_id", "agent_runs", ["requested_by_user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_agent_runs_requested_by_user_id", table_name="agent_runs")
    op.drop_index("ix_agent_runs_organization_id", table_name="agent_runs")
    op.drop_index("ix_agent_runs_id", table_name="agent_runs")
    op.drop_table("agent_runs")

    op.drop_column("organizations", "monthly_token_quota")
    op.drop_column("organizations", "subscription_status")
    op.drop_column("organizations", "subscription_plan")
    op.drop_column("organizations", "logo_url")
    op.drop_column("organizations", "description")
