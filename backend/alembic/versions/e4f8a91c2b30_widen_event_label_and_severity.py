"""Widen SecurityEvent.label and SecurityEvent.severity for PostgreSQL parity

Revision ID: e4f8a91c2b30
Revises: c8e42a1b9f70
Create Date: 2026-12-06 20:24:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e4f8a91c2b30"
down_revision: Union[str, Sequence[str], None] = "c8e42a1b9f70"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Non-destructively widen security_events.label and severity columns."""
    with op.batch_alter_table("security_events") as batch_op:
        batch_op.alter_column(
            "label",
            existing_type=sa.String(length=30),
            type_=sa.String(length=120),
            existing_nullable=True,
        )
        batch_op.alter_column(
            "severity",
            existing_type=sa.String(length=10),
            type_=sa.String(length=20),
            existing_nullable=True,
        )


def downgrade() -> None:
    """Revert security_events.label and severity column widths."""
    with op.batch_alter_table("security_events") as batch_op:
        batch_op.alter_column(
            "severity",
            existing_type=sa.String(length=20),
            type_=sa.String(length=10),
            existing_nullable=True,
        )
        batch_op.alter_column(
            "label",
            existing_type=sa.String(length=120),
            type_=sa.String(length=30),
            existing_nullable=True,
        )
