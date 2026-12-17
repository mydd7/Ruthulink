"""Indexes for common queries: driver trips, order recency, shop/driver
status filters, upload owner. Guarded: fresh DBs get them from create_all
with current metadata; existing Neon DB gets them here (alembic runs on
deploy via backend/Dockerfile CMD).
Revision ID: 0004
"""
import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

INDEXES = [
    ("ix_orders_driver_id", "orders", ["driver_id"]),
    ("ix_orders_created_at", "orders", ["created_at"]),
    ("ix_shops_status", "shops", ["status"]),
    ("ix_drivers_status", "drivers", ["status"]),
    ("ix_uploads_owner_id", "uploads", ["owner_id"]),
]


def upgrade():
    bind = op.get_bind()
    insp = sa.inspect(bind)
    tables = set(insp.get_table_names())
    for name, table, cols in INDEXES:
        if table not in tables:
            continue
        existing = {i["name"] for i in insp.get_indexes(table)}
        if name not in existing:
            op.create_index(name, table, cols)


def downgrade():
    for name, table, _cols in INDEXES:
        op.drop_index(name, table_name=table)
