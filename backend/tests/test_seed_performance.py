"""Regression guard for the 2026-12-19 seed startup incident (issue #17).

seed_real() used to do a per-row existence check (session.get) for every
village/product/shop: ~660 sequential queries to Neon on every container
start, which outlived the Cloudflare container startup window and got the
seed killed mid-run (API 500s). 304ad1b fixed it by bulk-loading existing
ids (3 SELECTs). These tests count the SQL statements seed_real() emits on
a scratch DB so a return to per-row queries fails CI instead of production.

Measured on the bulk path (sqlite): cold seed = 8 statements / 4 SELECTs,
warm re-seed (the every-container-start case) = 4 statements / 4 SELECTs.
The bounds below give ~5x headroom for a few future bulk tables/queries,
while a per-row pattern (~302 villages + 92 products + 272 shops = ~666
existence SELECTs) blows through them by more than an order of magnitude.
Bulk inserts are executemany, so the counts stay flat as the catalogue and
shop directory grow.
"""
from contextlib import asynccontextmanager

import pytest
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app import models  # noqa: F401  (register tables on Base.metadata)
from app.db import Base
from app.models import Product
from app.seed import seed_real

MAX_SELECTS = 20
MAX_STATEMENTS = 40


@asynccontextmanager
async def _scratch_maker(tmp_path):
    """Empty DB with only the schema, like a first container start."""
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path}/seed.db")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    try:
        yield engine, maker
    finally:
        await engine.dispose()


async def _seed_counting_statements(engine, maker):
    """Run seed_real once, returning (result, statement verbs in order)."""
    verbs = []

    def _count(conn, cursor, statement, parameters, context, executemany):
        verbs.append(statement.strip().split(None, 1)[0].upper())

    event.listen(engine.sync_engine, "before_cursor_execute", _count)
    try:
        async with maker() as session:
            result = await seed_real(session)
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", _count)
    return result, verbs


def _assert_bounded(verbs, phase):
    selects = verbs.count("SELECT")
    assert selects <= MAX_SELECTS, (
        f"{phase} seed issued {selects} SELECTs (bound {MAX_SELECTS}); "
        "per-row existence queries regress container startup (issue #17)"
    )
    assert len(verbs) <= MAX_STATEMENTS, (
        f"{phase} seed issued {len(verbs)} statements (bound {MAX_STATEMENTS}): {verbs}"
    )


@pytest.mark.asyncio
async def test_seed_query_count_stays_bounded_cold_and_warm(tmp_path):
    async with _scratch_maker(tmp_path) as (engine, maker):
        # Cold: empty DB, everything is inserted.
        result, verbs = await _seed_counting_statements(engine, maker)
        assert result["villages_added"] >= 302
        assert result["products"] == 92
        assert result["shops_added"] == 272
        _assert_bounded(verbs, "cold")

        # Warm: rows already exist. This is the production path on every
        # container start, and the one that was killed in 2026-12-19.
        result, verbs = await _seed_counting_statements(engine, maker)
        assert result["villages_added"] == 0
        assert result["shops_added"] == 0
        _assert_bounded(verbs, "warm")


@pytest.mark.asyncio
async def test_seed_never_overwrites_admin_set_mrp(tmp_path):
    async with _scratch_maker(tmp_path) as (engine, maker):
        async with maker() as session:
            await seed_real(session)

        # Admin edits: urea above its statutory seed MRP (26650), and an MRP
        # for a product the seed leaves null (unknown until admin confirms).
        async with maker() as session:
            urea = await session.get(Product, "urea-45")
            assert urea.mrp_paise == 26650
            urea.mrp_paise = 27000
            map50 = await session.get(Product, "map-50")
            assert map50.mrp_paise is None
            map50.mrp_paise = 12345
            await session.commit()

        # Re-seed (next container start) must preserve both admin values.
        async with maker() as session:
            await seed_real(session)
            assert (await session.get(Product, "urea-45")).mrp_paise == 27000
            assert (await session.get(Product, "map-50")).mrp_paise == 12345

        # Seed still fills an MRP that is missing (None), it just never
        # overwrites one that is set.
        async with maker() as session:
            urea = await session.get(Product, "urea-45")
            urea.mrp_paise = None
            await session.commit()
        async with maker() as session:
            await seed_real(session)
            assert (await session.get(Product, "urea-45")).mrp_paise == 26650
            assert (await session.get(Product, "map-50")).mrp_paise == 12345
