"""#359: admin overview cards must count server-side, not the loaded page.

The admin panel loads /admin/orders?limit=100 and /admin/disputes
(default 100), /admin/shops + /admin/drivers (default 500), then counted
those arrays for its stat cards — silently undercounting past the cap
while labelled "(live)".
"""
from sqlalchemy import select

from app.models import Dispute, Driver, Order, Shop, User

API = "/api/v1"


async def test_admin_overview_counts_beyond_page_caps(ctx, admin, farmer):
    c = ctx["client"]
    assert (await c.get(f"{API}/admin/overview", headers=farmer)).status_code == 403
    assert (await c.get(f"{API}/admin/overview")).status_code in (401, 403)

    async with ctx["maker"]() as s:
        shop = (await s.execute(select(Shop).limit(1))).scalars().first()
        user = (await s.execute(select(User).limit(1))).scalars().first()
        base_orders = len((await s.execute(select(Order.id))).scalars().all())
        base_open = len((await s.execute(
            select(Dispute.id).where(Dispute.status == "open"))).scalars().all())
        # 105 of each: past the 100-row page the panel loads.
        orders = [Order(farmer_id=user.id, shop_id=shop.id, fulfilment="pickup") for _ in range(105)]
        s.add_all(orders)
        await s.flush()
        s.add_all([Dispute(order_id=o.id, reason="x", status="open") for o in orders])
        s.add(Dispute(order_id=orders[0].id, reason="done", status="resolved"))
        s.add_all([Shop(name=f"Pending {i}", status="pending") for i in range(3)])
        s.add_all([Shop(name=f"Approved {i}", status="approved") for i in range(2)])
        s.add(Shop(name="Suspended", status="suspended"))
        s.add_all([Driver(name=f"Driver {i}", status="approved") for i in range(4)])
        s.add(Driver(name="Waiting", status="pending"))
        await s.commit()
        pending = len((await s.execute(
            select(Shop.id).where(Shop.status == "pending"))).scalars().all())
        approved = len((await s.execute(
            select(Shop.id).where(Shop.status == "approved"))).scalars().all())
        drivers = len((await s.execute(
            select(Driver.id).where(Driver.status == "approved"))).scalars().all())

    r = await c.get(f"{API}/admin/overview", headers=admin)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["orders"] == base_orders + 105
    assert body["disputes_open"] == base_open + 105  # resolved one excluded
    assert body["shops_pending"] == pending
    assert body["shops_approved"] == approved
    assert body["drivers_approved"] == drivers
    # Counts only — no row data / PII in the payload.
    assert set(body) == {"shops_pending", "shops_approved", "drivers_approved",
                         "orders", "disputes_open"}
