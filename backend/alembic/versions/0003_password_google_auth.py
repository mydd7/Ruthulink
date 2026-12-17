"""password + Google auth fields on users; phone nullable for Google-only users
Revision ID: 0003
"""
import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade():
    # Fresh DBs get these from 0001 create_all with current metadata; guard for existing DBs.
    bind = op.get_bind()
    cols = {c["name"]: c for c in sa.inspect(bind).get_columns("users")}
    for name in ("password_hash", "google_sub", "email"):
        if name not in cols:
            op.add_column("users", sa.Column(name, sa.String(), nullable=True))
    if cols.get("phone") is not None and not cols["phone"]["nullable"]:
        with op.batch_alter_table("users") as batch:
            batch.alter_column("phone", existing_type=sa.String(), nullable=True)
    indexes = {i["name"] for i in sa.inspect(bind).get_indexes("users")}
    for name, col in (("ix_users_google_sub", "google_sub"), ("ix_users_email", "email")):
        if name not in indexes:
            op.create_index(name, "users", [col])


def downgrade():
    for name in ("ix_users_email", "ix_users_google_sub"):
        op.drop_index(name, table_name="users")
    for name in ("email", "google_sub", "password_hash"):
        op.drop_column("users", name)
