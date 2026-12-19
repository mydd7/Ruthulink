"""Partial unique index: one shop per owner (claim flow guard).

Unclaimed directory listings have owner_id NULL and are exempt.
Guarded like 0004: fresh DBs get the index from create_all metadata.
Revision ID: 0005
"""
import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    insp = sa.inspect(bind)
    if "shops" not in set(insp.get_table_names()):
        return
    existing = {i["name"] for i in insp.get_indexes("shops")}
    if "uq_shops_owner_id" not in existing:
        op.create_index(
            "uq_shops_owner_id", "shops", ["owner_id"], unique=True,
            sqlite_where=sa.text("owner_id IS NOT NULL"),
            postgresql_where=sa.text("owner_id IS NOT NULL"),
        )


def downgrade():
    op.drop_index("uq_shops_owner_id", table_name="shops")
