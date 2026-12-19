"""Farmer's preferred delivery window (#50): asap|morning|evening.

Nullable; existing orders and pickup orders have no slot. Guarded like
0004-0015: fresh DBs get the column from create_all metadata.
Revision ID: 0016
"""
import sqlalchemy as sa
from alembic import op

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    insp = sa.inspect(bind)
    if "orders" not in set(insp.get_table_names()):
        return
    existing = {c["name"] for c in insp.get_columns("orders")}
    if "delivery_slot" not in existing:
        op.add_column("orders", sa.Column("delivery_slot", sa.String(), nullable=True))


def downgrade():
    op.drop_column("orders", "delivery_slot")
