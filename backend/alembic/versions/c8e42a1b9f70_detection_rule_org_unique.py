"""detection rule org scoped unique constraint

Revision ID: c8e42a1b9f70
Revises: db494705c6c4
Create Date: 2026-11-10 17:15:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c8e42a1b9f70'
down_revision: Union[str, None] = 'db494705c6c4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """
    Upgrade schema:
    1. Remove global unique requirement on detection_rules.name (re-index as non-unique).
    2. Add composite unique constraint uq_detection_rules_org_id_name on (org_id, name).
       This allows different tenants to have rules with the same name while ensuring
       uniqueness within each individual tenant.
    """
    with op.batch_alter_table('detection_rules', schema=None) as batch_op:
        try:
            batch_op.drop_index('ix_detection_rules_name')
        except Exception:
            pass
        batch_op.create_index('ix_detection_rules_name', ['name'], unique=False)
        batch_op.create_unique_constraint('uq_detection_rules_org_id_name', ['org_id', 'name'])


def downgrade() -> None:
    """
    Downgrade schema:
    Revert composite unique constraint and restore global unique index on name.
    """
    with op.batch_alter_table('detection_rules', schema=None) as batch_op:
        batch_op.drop_constraint('uq_detection_rules_org_id_name', type_='unique')
        try:
            batch_op.drop_index('ix_detection_rules_name')
        except Exception:
            pass
        batch_op.create_index('ix_detection_rules_name', ['name'], unique=True)
