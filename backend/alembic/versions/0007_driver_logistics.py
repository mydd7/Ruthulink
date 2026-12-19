"""Driver logistics: drop point, reports, bag check, fee method, driver verification.

Guarded like 0004-0006: fresh DBs get the columns from create_all metadata.
Revision ID: 0007
"""
import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None

ORDER_COLS = [
    ("report_photo_url", sa.String()),
    ("report_at", sa.DateTime(timezone=True)),
    ("drop_lat", sa.Float()),
    ("drop_lng", sa.Float()),
    ("loaded_at", sa.DateTime(timezone=True)),
    ("loading_photo_url", sa.String()),
    ("fee_method", sa.String()),
]
DRIVER_COLS = [
    ("vehicle_number", sa.String(), ""),
    ("licence_number", sa.String(), ""),
]


def upgrade():
    bind = op.get_bind()
    insp = sa.inspect(bind)
    tables = set(insp.get_table_names())
    if "orders" in tables:
        existing = {c["name"] for c in insp.get_columns("orders")}
        for name, type_ in ORDER_COLS:
            if name not in existing:
                op.add_column("orders", sa.Column(name, type_, nullable=True))
    if "drivers" in tables:
        existing = {c["name"] for c in insp.get_columns("drivers")}
        for name, type_, default in DRIVER_COLS:
            if name not in existing:
                op.add_column("drivers", sa.Column(name, type_, nullable=False, server_default=default))
        if "licence_expiry" not in existing:
            op.add_column("drivers", sa.Column("licence_expiry", sa.Date(), nullable=True))


def downgrade():
    for name, _ in reversed(ORDER_COLS):
        op.drop_column("orders", name)
    for name in ("licence_expiry", "licence_number", "vehicle_number"):
        op.drop_column("drivers", name)
