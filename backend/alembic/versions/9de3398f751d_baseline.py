"""baseline

Revision ID: 9de3398f751d
Revises:
Create Date: 2026-08-06 17:31:23.121804

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

# revision identifiers, used by Alembic.
revision: str = '9de3398f751d'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """
    Create initial pre-multi-tenant baseline tables on a fresh database.
    Uses table-existence guards so existing databases initialized via
    Base.metadata.create_all() are preserved without errors.
    """
    bind = op.get_bind()
    inspector = inspect(bind)

    # 1. Users
    if not inspector.has_table('users'):
        op.create_table(
            'users',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('username', sa.String(length=100), nullable=False),
            sa.Column('password_hash', sa.String(length=255), nullable=False),
            sa.Column('role', sa.String(length=20), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_users_username', 'users', ['username'], unique=True)

    # 2. Security Events (org_id is added in revision 54cabc1228de)
    if not inspector.has_table('security_events'):
        op.create_table(
            'security_events',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('timestamp', sa.DateTime(), nullable=False),
            sa.Column('source_ip', sa.String(length=45), nullable=False),
            sa.Column('destination_ip', sa.String(length=45), nullable=True),
            sa.Column('username', sa.String(length=100), nullable=True),
            sa.Column('event_type', sa.String(length=50), nullable=False),
            sa.Column('login_status', sa.String(length=20), nullable=True),
            sa.Column('failed_attempts', sa.Integer(), nullable=True),
            sa.Column('destination_port', sa.Integer(), nullable=True),
            sa.Column('protocol', sa.String(length=10), nullable=True),
            sa.Column('bytes_transferred', sa.BigInteger(), nullable=True),
            sa.Column('device_type', sa.String(length=30), nullable=True),
            sa.Column('country', sa.String(length=5), nullable=True),
            sa.Column('alert_type', sa.String(length=30), nullable=True),
            sa.Column('severity', sa.String(length=10), nullable=True),
            sa.Column('label', sa.String(length=30), nullable=True),
            sa.Column('risk_score', sa.Float(), nullable=True),
            sa.Column('ml_prediction', sa.String(length=20), nullable=True),
            sa.Column('ml_confidence', sa.Float(), nullable=True),
            sa.Column('rule_triggered', sa.Text(), nullable=True),
            sa.Column('recommendation', sa.Text(), nullable=True),
            sa.Column('escalation', sa.Boolean(), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_security_events_timestamp', 'security_events', ['timestamp'], unique=False)
        op.create_index('ix_security_events_source_ip', 'security_events', ['source_ip'], unique=False)
        op.create_index('ix_security_events_username', 'security_events', ['username'], unique=False)
        op.create_index('ix_security_events_event_type', 'security_events', ['event_type'], unique=False)
        op.create_index('ix_security_events_severity', 'security_events', ['severity'], unique=False)
        op.create_index('ix_events_severity_type', 'security_events', ['severity', 'event_type'], unique=False)
        op.create_index('ix_events_source_severity', 'security_events', ['source_ip', 'severity'], unique=False)

    # 3. Detection Rules (org_id added in 54cabc1228de; unique name scoped per org in c8e42a1b9f70)
    if not inspector.has_table('detection_rules'):
        op.create_table(
            'detection_rules',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('name', sa.String(length=255), nullable=False),
            sa.Column('description', sa.Text(), nullable=True),
            sa.Column('enabled', sa.Boolean(), nullable=False),
            sa.Column('severity', sa.String(length=20), nullable=False),
            sa.Column('priority', sa.String(length=5), nullable=True),
            sa.Column('category', sa.String(length=50), nullable=True),
            sa.Column('conditions', sa.JSON(), nullable=False),
            sa.Column('mitre_tactic', sa.String(length=100), nullable=True),
            sa.Column('mitre_technique', sa.String(length=100), nullable=True),
            sa.Column('created_by', sa.Integer(), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.Column('updated_at', sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(['created_by'], ['users.id']),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_detection_rules_name', 'detection_rules', ['name'], unique=True)
        op.create_index('ix_detection_rules_enabled', 'detection_rules', ['enabled'], unique=False)
        op.create_index('ix_detection_rules_severity', 'detection_rules', ['severity'], unique=False)
        op.create_index('ix_detection_rules_priority', 'detection_rules', ['priority'], unique=False)
        op.create_index('ix_detection_rules_category', 'detection_rules', ['category'], unique=False)
        op.create_index('ix_detection_rules_created_by', 'detection_rules', ['created_by'], unique=False)
        op.create_index('ix_detection_rules_created_at', 'detection_rules', ['created_at'], unique=False)
        op.create_index('ix_detection_rules_enabled_severity', 'detection_rules', ['enabled', 'severity'], unique=False)
        op.create_index('ix_detection_rules_category_enabled', 'detection_rules', ['category', 'enabled'], unique=False)

    # 4. Rule Execution History (org_id added in 54cabc1228de)
    if not inspector.has_table('rule_execution_history'):
        op.create_table(
            'rule_execution_history',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('rule_id', sa.Integer(), nullable=False),
            sa.Column('event_id', sa.Integer(), nullable=False),
            sa.Column('execution_timestamp', sa.DateTime(), nullable=True),
            sa.Column('execution_time_ms', sa.Float(), nullable=False),
            sa.Column('matched', sa.Boolean(), nullable=False),
            sa.Column('status', sa.String(length=20), nullable=False),
            sa.Column('failure_reason', sa.String(length=255), nullable=True),
            sa.ForeignKeyConstraint(['rule_id'], ['detection_rules.id']),
            sa.ForeignKeyConstraint(['event_id'], ['security_events.id']),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_rule_execution_history_rule_id', 'rule_execution_history', ['rule_id'], unique=False)
        op.create_index('ix_rule_execution_history_event_id', 'rule_execution_history', ['event_id'], unique=False)
        op.create_index('ix_rule_execution_history_execution_timestamp', 'rule_execution_history', ['execution_timestamp'], unique=False)
        op.create_index('ix_rule_execution_history_matched', 'rule_execution_history', ['matched'], unique=False)
        op.create_index('ix_rule_execution_history_status', 'rule_execution_history', ['status'], unique=False)
        op.create_index('ix_rule_history_rule_status', 'rule_execution_history', ['rule_id', 'status'], unique=False)
        op.create_index('ix_rule_history_rule_matched', 'rule_execution_history', ['rule_id', 'matched'], unique=False)

    # 5. Attack Chains (org_id added in 54cabc1228de)
    if not inspector.has_table('attack_chains'):
        op.create_table(
            'attack_chains',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('name', sa.String(length=200), nullable=True),
            sa.Column('source_ip', sa.String(length=45), nullable=True),
            sa.Column('target_system', sa.String(length=45), nullable=True),
            sa.Column('username', sa.String(length=100), nullable=True),
            sa.Column('start_time', sa.DateTime(), nullable=True),
            sa.Column('end_time', sa.DateTime(), nullable=True),
            sa.Column('severity', sa.String(length=10), nullable=True),
            sa.Column('risk_score', sa.Float(), nullable=True),
            sa.Column('status', sa.String(length=20), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.PrimaryKeyConstraint('id'),
        )

    # 6. Attack Chain Stages (org_id added in 54cabc1228de)
    if not inspector.has_table('attack_chain_stages'):
        op.create_table(
            'attack_chain_stages',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('chain_id', sa.Integer(), nullable=False),
            sa.Column('stage_number', sa.Integer(), nullable=False),
            sa.Column('attack_type', sa.String(length=30), nullable=True),
            sa.Column('timestamp', sa.DateTime(), nullable=True),
            sa.Column('description', sa.Text(), nullable=True),
            sa.Column('severity', sa.String(length=10), nullable=True),
            sa.Column('event_id', sa.Integer(), nullable=True),
            sa.ForeignKeyConstraint(['chain_id'], ['attack_chains.id']),
            sa.ForeignKeyConstraint(['event_id'], ['security_events.id']),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_attack_chain_stages_chain_id', 'attack_chain_stages', ['chain_id'], unique=False)

    # 7. Compliance Violations (org_id added in 54cabc1228de)
    if not inspector.has_table('compliance_violations'):
        op.create_table(
            'compliance_violations',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('timestamp', sa.DateTime(), nullable=False),
            sa.Column('violation_type', sa.String(length=50), nullable=True),
            sa.Column('username', sa.String(length=100), nullable=True),
            sa.Column('source_ip', sa.String(length=45), nullable=True),
            sa.Column('description', sa.Text(), nullable=True),
            sa.Column('policy', sa.String(length=100), nullable=True),
            sa.Column('severity', sa.String(length=10), nullable=True),
            sa.Column('status', sa.String(length=20), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_compliance_violations_timestamp', 'compliance_violations', ['timestamp'], unique=False)
        op.create_index('ix_compliance_violations_violation_type', 'compliance_violations', ['violation_type'], unique=False)

    # 8. Incident Recommendations (org_id added in 54cabc1228de)
    if not inspector.has_table('incident_recommendations'):
        op.create_table(
            'incident_recommendations',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('event_id', sa.Integer(), nullable=True),
            sa.Column('timestamp', sa.DateTime(), nullable=True),
            sa.Column('source_ip', sa.String(length=45), nullable=True),
            sa.Column('username', sa.String(length=100), nullable=True),
            sa.Column('attack_type', sa.String(length=30), nullable=True),
            sa.Column('severity', sa.String(length=10), nullable=True),
            sa.Column('risk_score', sa.Float(), nullable=True),
            sa.Column('reason', sa.Text(), nullable=True),
            sa.Column('recommendation', sa.Text(), nullable=True),
            sa.Column('escalation_level', sa.String(length=20), nullable=True),
            sa.Column('status', sa.String(length=20), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(['event_id'], ['security_events.id']),
            sa.PrimaryKeyConstraint('id'),
        )

    # 9. ML Model Metrics
    if not inspector.has_table('ml_model_metrics'):
        op.create_table(
            'ml_model_metrics',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('model_name', sa.String(length=50), nullable=False),
            sa.Column('accuracy', sa.Float(), nullable=True),
            sa.Column('precision_score', sa.Float(), nullable=True),
            sa.Column('recall', sa.Float(), nullable=True),
            sa.Column('f1_score', sa.Float(), nullable=True),
            sa.Column('trained_at', sa.DateTime(), nullable=True),
            sa.Column('is_active', sa.Boolean(), nullable=True),
            sa.PrimaryKeyConstraint('id'),
        )

    # 10. Alerts (org_id column exists here; FK is added in 54cabc1228de and NOT NULL in db494705c6c4)
    if not inspector.has_table('alerts'):
        op.create_table(
            'alerts',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('org_id', sa.Integer(), nullable=True),
            sa.Column('title', sa.String(length=255), nullable=False),
            sa.Column('description', sa.Text(), nullable=True),
            sa.Column('severity', sa.String(length=20), nullable=False),
            sa.Column('priority', sa.String(length=5), nullable=True),
            sa.Column('status', sa.String(length=20), nullable=False),
            sa.Column('source', sa.String(length=20), nullable=False),
            sa.Column('rule_id', sa.Integer(), nullable=True),
            sa.Column('event_id', sa.Integer(), nullable=True),
            sa.Column('source_ip', sa.String(length=45), nullable=True),
            sa.Column('destination_ip', sa.String(length=45), nullable=True),
            sa.Column('assigned_to', sa.Integer(), nullable=True),
            sa.Column('assigned_at', sa.DateTime(), nullable=True),
            sa.Column('acknowledged_at', sa.DateTime(), nullable=True),
            sa.Column('resolved_at', sa.DateTime(), nullable=True),
            sa.Column('closed_at', sa.DateTime(), nullable=True),
            sa.Column('mitre_tactic', sa.String(length=100), nullable=True),
            sa.Column('mitre_technique', sa.String(length=100), nullable=True),
            sa.Column('dedup_key', sa.String(length=255), nullable=True),
            sa.Column('dedup_count', sa.Integer(), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.Column('updated_at', sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(['event_id'], ['security_events.id']),
            sa.ForeignKeyConstraint(['assigned_to'], ['users.id']),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_alerts_org_id', 'alerts', ['org_id'], unique=False)
        op.create_index('ix_alerts_severity', 'alerts', ['severity'], unique=False)
        op.create_index('ix_alerts_status', 'alerts', ['status'], unique=False)
        op.create_index('ix_alerts_source_ip', 'alerts', ['source_ip'], unique=False)
        op.create_index('ix_alerts_assigned_to', 'alerts', ['assigned_to'], unique=False)
        op.create_index('ix_alerts_dedup_key', 'alerts', ['dedup_key'], unique=False)
        op.create_index('ix_alerts_status_severity', 'alerts', ['status', 'severity'], unique=False)
        op.create_index('ix_alerts_assigned', 'alerts', ['assigned_to', 'status'], unique=False)
        op.create_index('ix_alerts_created', 'alerts', ['created_at'], unique=False)

    # 11. Alert Comments
    if not inspector.has_table('alert_comments'):
        op.create_table(
            'alert_comments',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('alert_id', sa.Integer(), nullable=False),
            sa.Column('author_id', sa.Integer(), nullable=False),
            sa.Column('content', sa.Text(), nullable=False),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(['alert_id'], ['alerts.id']),
            sa.ForeignKeyConstraint(['author_id'], ['users.id']),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_alert_comments_alert_id', 'alert_comments', ['alert_id'], unique=False)

    # 12. Alert History
    if not inspector.has_table('alert_history'):
        op.create_table(
            'alert_history',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('alert_id', sa.Integer(), nullable=False),
            sa.Column('actor_id', sa.Integer(), nullable=True),
            sa.Column('action', sa.String(length=50), nullable=False),
            sa.Column('old_value', sa.String(length=100), nullable=True),
            sa.Column('new_value', sa.String(length=100), nullable=True),
            sa.Column('details', sa.Text(), nullable=True),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(['alert_id'], ['alerts.id']),
            sa.ForeignKeyConstraint(['actor_id'], ['users.id']),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index('ix_alert_history_alert_id', 'alert_history', ['alert_id'], unique=False)


def downgrade() -> None:
    """Drop baseline tables in reverse dependency order."""
    bind = op.get_bind()
    inspector = inspect(bind)

    for table_name in [
        'alert_history',
        'alert_comments',
        'alerts',
        'ml_model_metrics',
        'incident_recommendations',
        'compliance_violations',
        'attack_chain_stages',
        'attack_chains',
        'rule_execution_history',
        'detection_rules',
        'security_events',
        'users',
    ]:
        if inspector.has_table(table_name):
            op.drop_table(table_name)
