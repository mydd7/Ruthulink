"""Farmers rate the driver after delivery (#48, part 1).

Guarded like 0004-0012: fresh DBs get the columns from create_all metadata.
A driver with no ratings has rating NULL (never a seeded value).
Revision ID: 0013
"""
import sqlalchemy as sa
from alembic import op

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None

COLS = {
    "orders": [("driver_rating", sa.Integer())],
    "drivers": [("rating", sa.Float()), ("rating_count", sa.Integer())],
}


def upgrade():
    bind = op.get_bind()
    insp = sa.inspect(bind)
    tables = set(insp.get_table_names())
    for table, cols in COLS.items():
        if table not in tables:
            continue
        existing = {c["name"] for c in insp.get_columns(table)}
        for name, type_ in cols:
            if name not in existing:
                op.add_column(table, sa.Column(name, type_, nullable=True))


def downgrade():
    for table, cols in COLS.items():
        for name, _ in reversed(cols):
            op.drop_column(table, name)
