"""Farmer alerts: language per user and one pay reminder per window (#711).

Nullable columns only. Guarded like 0004-0021: fresh DBs get them from
create_all metadata.
Revision ID: 0022
"""
import sqlalchemy as sa
from alembic import op

revision = "0022"
down_revision = "0021"
branch_labels = None
depends_on = None

COLUMNS = (("users", "lang", sa.String()), ("orders", "pay_reminded_at", sa.DateTime(timezone=True)))


def upgrade():
    insp = sa.inspect(op.get_bind())
    tables = set(insp.get_table_names())
    for table, name, kind in COLUMNS:
        if table in tables and name not in {c["name"] for c in insp.get_columns(table)}:
            op.add_column(table, sa.Column(name, kind, nullable=True))


def downgrade():
    for table, name, _ in COLUMNS:
        op.drop_column(table, name)
