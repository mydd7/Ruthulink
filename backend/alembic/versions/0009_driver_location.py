"""Latest driver position on an active trip (#39).

Guarded like 0004-0008: fresh DBs get the columns from create_all metadata.
Revision ID: 0009
"""
import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None

ORDER_COLS = [
    ("driver_lat", sa.Float()),
    ("driver_lng", sa.Float()),
    ("driver_location_at", sa.DateTime(timezone=True)),
]


def upgrade():
    bind = op.get_bind()
    insp = sa.inspect(bind)
    if "orders" not in set(insp.get_table_names()):
        return
    existing = {c["name"] for c in insp.get_columns("orders")}
    for name, type_ in ORDER_COLS:
        if name not in existing:
            op.add_column("orders", sa.Column(name, type_, nullable=True))


def downgrade():
    for name, _ in reversed(ORDER_COLS):
        op.drop_column("orders", name)
