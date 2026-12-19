"""One-time support code for delivery when the farmer's phone is off (#42).

Guarded like 0004-0009: fresh DBs get the columns from create_all metadata.
Revision ID: 0010
"""
import sqlalchemy as sa
from alembic import op

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None

ORDER_COLS = [
    ("support_code_hash", sa.String()),
    ("support_code_expires_at", sa.DateTime(timezone=True)),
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
