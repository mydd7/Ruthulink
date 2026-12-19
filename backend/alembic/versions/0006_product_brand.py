"""Product brand/manufacturer/grade columns (branded catalogue).

Guarded like 0004/0005: fresh DBs get the columns from create_all metadata.
Revision ID: 0006
"""
import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    insp = sa.inspect(bind)
    if "products" not in set(insp.get_table_names()):
        return
    existing = {c["name"] for c in insp.get_columns("products")}
    for col in ("brand", "manufacturer", "grade"):
        if col not in existing:
            op.add_column("products", sa.Column(
                col, sa.String(), nullable=False, server_default=""))


def downgrade():
    for col in ("grade", "manufacturer", "brand"):
        op.drop_column("products", col)
