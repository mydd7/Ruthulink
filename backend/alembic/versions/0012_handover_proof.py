"""Handover proof on delivery (#42, part 2): time, optional photo and GPS.

Guarded like 0004-0011: fresh DBs get the columns from create_all metadata.
Revision ID: 0012
"""
import sqlalchemy as sa
from alembic import op

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None

ORDER_COLS = [
    ("delivered_at", sa.DateTime(timezone=True)),
    ("handover_photo_url", sa.String()),
    ("handover_lat", sa.Float()),
    ("handover_lng", sa.Float()),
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
