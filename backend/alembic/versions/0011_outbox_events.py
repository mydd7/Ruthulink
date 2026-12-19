"""Event-driven phase 1 (#80): outbox_events + processed_events.

Additive only (two new tables), guarded like 0004-0007: fresh DBs get
both from create_all metadata. Safe on Neon: no existing table touched.
Revision ID: 0011
"""
import sqlalchemy as sa
from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    if "outbox_events" not in tables:
        op.create_table(
            "outbox_events",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("event_id", sa.String(), nullable=False),
            sa.Column("event_type", sa.String(), nullable=False),
            sa.Column("aggregate_type", sa.String(), nullable=False),
            sa.Column("aggregate_id", sa.String(), nullable=False),
            sa.Column("correlation_id", sa.String(), nullable=False, server_default=""),
            sa.Column("payload", sa.Text(), nullable=False, server_default="{}"),
            sa.Column("status", sa.String(), nullable=False, server_default="pending"),
            sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("next_attempt_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("lease_until", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_error", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
            sa.UniqueConstraint("event_id"),
        )
        op.create_index("ix_outbox_events_event_id", "outbox_events", ["event_id"])
        op.create_index("ix_outbox_events_event_type", "outbox_events", ["event_type"])
        op.create_index("ix_outbox_events_aggregate_type", "outbox_events", ["aggregate_type"])
        op.create_index("ix_outbox_events_aggregate_id", "outbox_events", ["aggregate_id"])
        op.create_index("ix_outbox_events_correlation_id", "outbox_events", ["correlation_id"])
        op.create_index("ix_outbox_events_status", "outbox_events", ["status"])
        op.create_index("ix_outbox_events_next_attempt_at", "outbox_events", ["next_attempt_at"])
        op.create_index("ix_outbox_status_next", "outbox_events", ["status", "next_attempt_at"])
        op.create_index("ix_outbox_aggregate", "outbox_events",
                        ["aggregate_type", "aggregate_id", "id"])
    if "processed_events" not in tables:
        op.create_table(
            "processed_events",
            sa.Column("id", sa.String(), primary_key=True),
            sa.Column("consumer_name", sa.String(), nullable=False),
            sa.Column("event_id", sa.String(), nullable=False),
            sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
            sa.UniqueConstraint("consumer_name", "event_id"),
        )
        op.create_index("ix_processed_events_consumer_name", "processed_events", ["consumer_name"])
        op.create_index("ix_processed_events_event_id", "processed_events", ["event_id"])


def downgrade():
    op.drop_table("processed_events")
    op.drop_table("outbox_events")
