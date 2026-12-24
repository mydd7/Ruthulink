"""Cancel after accept and refund record (#710).

Nullable columns only: old rows mean "nothing to give back". Guarded like
0004-0020: fresh DBs get them from create_all metadata.
Revision ID: 0021
"""
import sqlalchemy as sa
from alembic import op

revision = "0021"
down_revision = "0020"
branch_labels = None
depends_on = None

INDEX = "ix_orders_refund_status"
COLUMNS = {
    "cancel_reason": sa.Text(), "cancelled_by": sa.String(),
    "refund_status": sa.String(), "refund_method": sa.String(),
    "refund_updated_at": sa.DateTime(timezone=True),
    "payment_refused_at": sa.DateTime(timezone=True),
}


def upgrade():
    insp = sa.inspect(op.get_bind())
    if "orders" not in set(insp.get_table_names()):
        return
    existing = {c["name"] for c in insp.get_columns("orders")}
    for name, kind in COLUMNS.items():
        if name not in existing:
            op.add_column("orders", sa.Column(name, kind, nullable=True))
    if INDEX not in {i["name"] for i in insp.get_indexes("orders")}:
        op.create_index(INDEX, "orders", ["refund_status"])


def downgrade():
    op.drop_index(INDEX, table_name="orders")
    for name in COLUMNS:
        op.drop_column("orders", name)
