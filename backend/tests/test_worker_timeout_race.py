"""Regression tests for #241: worker timeouts must claim transitions
atomically, so a concurrent accept/pay/driver-accept that commits after
the worker's snapshot is never overwritten by an expiry."""
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app.models import Order, ShopStock
from app.worker import run_timeouts

pytestmark = pytest.mark.asyncio


async def make_order(client, farmer, fulfilment="pickup", qty=1):
    r = await client.post("/api/v1/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": fulfilment, "village_id": "v1",
        "items": [{"product_id": "p7", "qty": qty}]})
    assert r.status_code == 201, r.text
    return r.json()


async def stock_qty(ctx):
    async with ctx["maker"]() as s:
        st = (await s.execute(select(ShopStock).where(
            ShopStock.shop_id == "s1", ShopStock.product_id == "p7"))).scalars().first()
        return st.qty


async def test_worker_does_not_expire_payment_declared_after_snapshot(ctx, farmer, shop):
    c = ctx["client"]
    before = await stock_qty(ctx)
    o = await make_order(c, farmer, "pickup", qty=1)
    await c.post(f"/api/v1/orders/{o['id']}/accept", headers=shop)
    assert await stock_qty(ctx) == before - 1  # reserved on accept
    async with ctx["maker"]() as s:
        # Worker's stale snapshot: awaiting_payment, nothing declared.
        snap = await s.get(Order, o["id"])
        assert snap.state == "awaiting_payment" and not snap.payment_declared
        # Farmer declares UPI payment and it commits before the worker runs.
        async with ctx["maker"]() as other:
            row = await other.get(Order, o["id"])
            row.payment_declared = True
            row.payment_method = "upi"
            await other.commit()
        counts = await run_timeouts(s, datetime.now(timezone.utc) + timedelta(hours=2))
    assert counts["payment_expired"] == 0
    got = (await c.get(f"/api/v1/orders/{o['id']}", headers=farmer)).json()
    assert got["state"] == "awaiting_payment"
    assert await stock_qty(ctx) == before - 1  # stock not released


async def test_worker_does_not_expire_order_accepted_after_snapshot(ctx, farmer, shop):
    c = ctx["client"]
    o = await make_order(c, farmer, "pickup", qty=1)
    async with ctx["maker"]() as setup:
        row = await setup.get(Order, o["id"])
        row.shop_deadline = datetime.now(timezone.utc) - timedelta(minutes=1)
        await setup.commit()
    async with ctx["maker"]() as s:
        snap = await s.get(Order, o["id"])
        assert snap.state == "requested"
        # Shop accept commits (pickup -> awaiting_payment) after the snapshot.
        async with ctx["maker"]() as other:
            row = await other.get(Order, o["id"])
            row.state = "awaiting_payment"
            row.payment_deadline = datetime.now(timezone.utc) + timedelta(minutes=60)
            await other.commit()
        counts = await run_timeouts(s, datetime.now(timezone.utc) + timedelta(minutes=31))
    assert counts["shop_expired"] == 0
    got = (await c.get(f"/api/v1/orders/{o['id']}", headers=farmer)).json()
    assert got["state"] == "awaiting_payment"
