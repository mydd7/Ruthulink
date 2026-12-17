"""real shop listing fields + nullable MRP
Revision ID: 0002
"""
import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

def upgrade():
    # Fresh DBs get these from 0001 create_all with current metadata; guard for existing DBs.
    bind = op.get_bind()
    cols = {c["name"] for c in sa.inspect(bind).get_columns("shops")}
    for name, type_, default in [
        ("mandal", sa.String(), ""), ("address", sa.Text(), ""),
        ("location_precision", sa.String(), "mandal"),
        ("claimed", sa.Boolean(), False), ("source", sa.String(), ""),
    ]:
        if name not in cols:
            op.add_column("shops", sa.Column(name, type_, nullable=False, server_default=str(default).lower() if isinstance(default, bool) else default))
    with op.batch_alter_table("products") as batch:
        batch.alter_column("mrp_paise", existing_type=sa.Integer(), nullable=True)

def downgrade():
    for name in ("mandal", "address", "location_precision", "claimed", "source"):
        op.drop_column("shops", name)
