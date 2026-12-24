"""One order per checkout attempt (#709).

Nullable key sent by the farmer app plus a unique index per farmer, so a
re-sent order returns the first one. Old rows and old apps keep NULL, which
never clashes. Guarded like 0004-0018: fresh DBs get both from create_all.

Number 0019 is used by the open pull request #658, so this file skips it.
Whichever of the two merges second must point its down_revision at the
other, or tests/test_migration_chain.py fails (two heads).
Revision ID: 0020
"""
import sqlalchemy as sa
from alembic import op

revision = "0020"
down_revision = "0018"
branch_labels = None
depends_on = None

INDEX = "uq_orders_farmer_client_key"


def upgrade():
    insp = sa.inspect(op.get_bind())
    if "orders" not in set(insp.get_table_names()):
        return
    if "client_key" not in {c["name"] for c in insp.get_columns("orders")}:
        op.add_column("orders", sa.Column("client_key", sa.String(), nullable=True))
    if INDEX not in {i["name"] for i in insp.get_indexes("orders")}:
        op.create_index(INDEX, "orders", ["farmer_id", "client_key"], unique=True)


def downgrade():
    op.drop_index(INDEX, table_name="orders")
    op.drop_column("orders", "client_key")
