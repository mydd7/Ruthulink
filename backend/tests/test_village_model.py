"""Regression #146: Village must match the production table shape.

brand/manufacturer/grade are Product fields that were copy-pasted onto
Village (df90cdc) without a migration, so production `villages` has no
such columns. Fresh-DB create_all hid it; the first seed inserting new
villages (#116) crashed container boot. This test builds the production
table shape by hand and inserts through the ORM + seed path.
"""
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

from app.db import Base
from app import models  # noqa
from app.models import Village
from app.seed import seed_real


def test_village_has_no_product_columns():
    cols = set(Village.__table__.columns.keys())
    assert cols == {"id", "name", "name_te", "mandal", "lat", "lng"}, cols


@pytest.mark.asyncio
async def test_seed_inserts_villages_into_production_shaped_table(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path}/prod.db")
    async with engine.begin() as conn:
        # Production villages shape (pre-brand-fields), everything else fresh.
        await conn.execute(text(
            "CREATE TABLE villages (id VARCHAR PRIMARY KEY, name VARCHAR NOT NULL, "
            "name_te VARCHAR NOT NULL, mandal VARCHAR NOT NULL, "
            "lat FLOAT NOT NULL, lng FLOAT NOT NULL)"))
        tables = [t for t in Base.metadata.sorted_tables if t.name != "villages"]
        await conn.run_sync(lambda sync: Base.metadata.create_all(sync, tables=tables))
    maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with maker() as s:
        result = await seed_real(s)
    assert result["villages_added"] == 373
    async with maker() as s:
        again = await seed_real(s)
    assert again["villages_added"] == 0
    await engine.dispose()
