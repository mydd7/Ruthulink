"""Shops nobody has rated show no rating (#105).

Shop.rating used to default to 4.5, so a newly registered shop showed a
4.5 star badge before any farmer rated it. Data only: reset rating to 0
for every shop with no rated order. Shops with real ratings keep the
average that /orders/{id}/rate already maintains.
Revision ID: 0014
"""
import sqlalchemy as sa
from alembic import op

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None

RESET_UNRATED = (
    "UPDATE shops SET rating = 0 WHERE id NOT IN "
    "(SELECT DISTINCT shop_id FROM orders WHERE rating IS NOT NULL AND shop_id IS NOT NULL)")


def upgrade():
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    if "shops" not in tables or "orders" not in tables:
        return
    op.execute(sa.text(RESET_UNRATED))


def downgrade():
    # The old 4.5 values were never real ratings; nothing to restore.
    pass
