"""Contact mobile for Google-only farmers (#269).

Nullable; phone-login users never need it. Guarded like 0004-0017: fresh
DBs get the column from create_all metadata.
Revision ID: 0018
"""
import sqlalchemy as sa
from alembic import op

revision = "0018"
down_revision = "0017"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    insp = sa.inspect(bind)
    if "users" not in set(insp.get_table_names()):
        return
    existing = {c["name"] for c in insp.get_columns("users")}
    if "contact_phone" not in existing:
        op.add_column("users", sa.Column("contact_phone", sa.String(), nullable=True))


def downgrade():
    op.drop_column("users", "contact_phone")
