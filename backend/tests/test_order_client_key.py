"""One tap, one order (#709).

The farmer app re-sends an order when the reply was lost, because it cannot
know that the server already saved it. The repeat carries the same
`client_key`, and must return the order that already exists.
"""
import asyncio

from sqlalchemy import func, select

from app.events import relay_once
from app.models import Notification, Order, Shop, ShopStock
from tests.conftest import login

KEY = "k-lost-reply-0001"


def body(key=KEY, **over):
    return {"shop_id": "s1", "fulfilment": "pickup",
            "items": [{"product_id": "p7", "qty": 1}],
            **({"client_key": key} if key else {}), **over}


async def count_orders(ctx):
    async with ctx["maker"]() as s:
        return (await s.execute(select(func.count()).select_from(Order))).scalar()


async def test_repeat_after_a_lost_reply_is_the_same_order(ctx, farmer):
    c = ctx["client"]
    before = await count_orders(ctx)
    first = await c.post("/api/v1/orders", headers=farmer, json=body())
    assert first.status_code == 201, first.text
    again = await c.post("/api/v1/orders", headers=farmer, json=body())
    assert again.status_code == 200, again.text
    assert again.json()["id"] == first.json()["id"]
    assert again.json()["pickup_code"] == first.json()["pickup_code"]
    assert await count_orders(ctx) == before + 1


async def test_repeat_does_not_ring_the_shop_twice(ctx, farmer, shop):
    c = ctx["client"]
    for _ in range(3):
        await c.post("/api/v1/orders", headers=farmer, json=body())
    await relay_once(ctx["maker"])
    async with ctx["maker"]() as s:
        rows = (await s.execute(select(Notification).where(Notification.title == "New order"))).scalars().all()
    assert len(rows) == 1


async def test_two_copies_at_the_same_moment_make_one_order(ctx, farmer):
    c = ctx["client"]
    before = await count_orders(ctx)
    replies = await asyncio.gather(*[
        c.post("/api/v1/orders", headers=farmer, json=body()) for _ in range(5)])
    assert {r.status_code for r in replies} <= {200, 201}, [r.text for r in replies]
    assert len({r.json()["id"] for r in replies}) == 1
    assert await count_orders(ctx) == before + 1


async def test_repeat_works_after_the_shop_closed_or_sold_out(ctx, farmer):
    c = ctx["client"]
    first = (await c.post("/api/v1/orders", headers=farmer, json=body())).json()
    async with ctx["maker"]() as s:
        (await s.get(Shop, "s1")).is_open = False
        for row in (await s.execute(select(ShopStock).where(ShopStock.shop_id == "s1"))).scalars():
            row.out_of_stock = True
        await s.commit()
    r = await c.post("/api/v1/orders", headers=farmer, json=body())
    assert r.status_code == 200 and r.json()["id"] == first["id"]
    # A new order at the closed shop is still refused.
    assert (await c.post("/api/v1/orders", headers=farmer, json=body("k-another-0002"))).status_code == 404


async def test_repeat_returns_the_order_as_it_stands_now(ctx, farmer, shop):
    c = ctx["client"]
    first = (await c.post("/api/v1/orders", headers=farmer, json=body())).json()
    await c.post(f"/api/v1/orders/{first['id']}/accept", headers=shop)
    r = await c.post("/api/v1/orders", headers=farmer, json=body())
    assert r.status_code == 200 and r.json()["state"] == "awaiting_payment"


async def test_a_new_key_is_a_new_order(ctx, farmer):
    c = ctx["client"]
    a = (await c.post("/api/v1/orders", headers=farmer, json=body("k-first-000001"))).json()
    b = await c.post("/api/v1/orders", headers=farmer, json=body("k-second-00002"))
    assert b.status_code == 201 and b.json()["id"] != a["id"]


async def test_old_apps_without_a_key_still_work(ctx, farmer):
    c = ctx["client"]
    a = await c.post("/api/v1/orders", headers=farmer, json=body(None))
    b = await c.post("/api/v1/orders", headers=farmer, json=body(None))
    assert a.status_code == b.status_code == 201
    assert a.json()["id"] != b.json()["id"]


async def test_key_belongs_to_one_farmer(ctx, farmer):
    c = ctx["client"]
    mine = (await c.post("/api/v1/orders", headers=farmer, json=body())).json()
    other = await login(c, "9000000021", "farmer")
    r = await c.post("/api/v1/orders", headers=other, json=body())
    assert r.status_code == 201 and r.json()["id"] != mine["id"]


async def test_same_key_for_a_different_order_is_refused(ctx, farmer):
    # Never hand back an order that is not what was asked for.
    c = ctx["client"]
    await c.post("/api/v1/orders", headers=farmer, json=body())
    r = await c.post("/api/v1/orders", headers=farmer,
                     json=body(items=[{"product_id": "p7", "qty": 2}]))
    assert r.status_code == 409


async def test_key_shape_is_checked(ctx, farmer):
    c = ctx["client"]
    for bad in ("short", "x" * 65, "has spaces in it", "<script>alert</script>"):
        assert (await c.post("/api/v1/orders", headers=farmer, json=body(bad))).status_code == 422
