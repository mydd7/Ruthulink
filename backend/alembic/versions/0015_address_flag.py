"""Driver flags a hard-to-reach drop point (#48, part 2).

Guarded like 0004-0014: fresh DBs get the columns from create_all metadata.
Revision ID: 0015
"""
import sqlalchemy as sa
from alembic import op

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None

ORDER_COLS = [
    ("address_flag", sa.String()),
    ("address_flag_note", sa.Text()),
    ("address_flag_at", sa.DateTime(timezone=True)),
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
