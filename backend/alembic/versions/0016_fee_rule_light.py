"""Light-order fee rule columns (#53 two-wheeler trips).

Guarded like 0004-0015: fresh DBs get the columns from create_all metadata.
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
    if "fee_rules" not in set(insp.get_table_names()):
        return
    existing = {c["name"] for c in insp.get_columns("fee_rules")}
    if "light_base_paise" not in existing:
        op.add_column("fee_rules", sa.Column("light_base_paise", sa.Integer(), nullable=True))
    if "light_max_kg" not in existing:
        op.add_column("fee_rules", sa.Column(
            "light_max_kg", sa.Float(), nullable=False, server_default="40"))


def downgrade():
    op.drop_column("fee_rules", "light_max_kg")
    op.drop_column("fee_rules", "light_base_paise")
