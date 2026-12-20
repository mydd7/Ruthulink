"""Event phase 2 (#82): trip.offered.v1 driver-offer fan-out.

Shop-accept / driver-release emit the event in the state-change
transaction; the relay's driver_offers consumer selects eligible
drivers at consume time and pushes the loud new-trip alert. No alert
runs in the request path, stale offers are skipped, redelivery dedupes.
"""
import json
from datetime import datetime, timedelta, timezone
import pytest
from sqlalchemy import select
from app.events import relay_once
from app.models import Driver, Notification, Order, OutboxEvent

pytestmark = pytest.mark.asyncio
API = "/api/v1"


async def new_delivery(c, farmer, shop):
    r = await c.post(f"{API}/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": "delivery", "village_id": "v2",
        "items": [{"product_id": "p7", "qty": 2}]})
    assert r.status_code == 201, r.text
    o = r.json()
    r = await c.post(f"{API}/orders/{o['id']}/accept", headers=shop)
    assert r.json()["state"] == "awaiting_driver", r.text
    return o


async def new_trip_users(ctx, order_id):
    async with ctx["maker"]() as s:
        rows = (await s.execute(select(Notification).where(
            Notification.order_id == order_id,
            Notification.title == "New trip"))).scalars().all()
        return [n.user_id for n in rows]


async def set_driver(ctx, driver_id, **fields):
    async with ctx["maker"]() as s:
        d = await s.get(Driver, driver_id)
        for k, v in fields.items():
            setattr(d, k, v)
        await s.commit()


async def test_accept_emits_trip_offered_no_pii_alert_waits_for_relay(ctx, farmer, shop):
    o = await new_delivery(ctx["client"], farmer, shop)
    async with ctx["maker"]() as s:
        evs = (await s.execute(select(OutboxEvent).where(
            OutboxEvent.event_type == "trip.offered.v1"))).scalars().all()
    assert len(evs) == 1 and evs[0].aggregate_id == o["id"]
    payload = json.loads(evs[0].payload)
    assert payload["order_id"] == o["id"] and payload["shop_id"] == "s1"
    assert payload["bags"] == 2 and payload["weight_kg"] > 0
    # No farmer PII in the offer payload.
    assert "farmer_id" not in payload and "phone" not in payload
    # Alert is NOT sent in the shop-accept request path.
    assert await new_trip_users(ctx, o["id"]) == []
    await relay_once(ctx["maker"])
    assert sorted(await new_trip_users(ctx, o["id"])) == ["u-d1", "u-d2"]  # d3 offline
    # At-least-once redelivery dedupes via processed_events.
    async with ctx["maker"]() as s:
        ev = (await s.execute(select(OutboxEvent).where(
            OutboxEvent.event_type == "trip.offered.v1"))).scalars().one()
        ev.status = "pending"; ev.next_attempt_at = datetime.now(timezone.utc)
        await s.commit()
    await relay_once(ctx["maker"])
    assert sorted(await new_trip_users(ctx, o["id"])) == ["u-d1", "u-d2"]


async def test_eligibility_decided_at_consume_time(ctx, farmer, shop):
    o = await new_delivery(ctx["client"], farmer, shop)
    # d1 goes offline and d3 comes online after shop-accept, before relay.
    await set_driver(ctx, "d1", is_online=False)
    await set_driver(ctx, "d3", is_online=True)
    await relay_once(ctx["maker"])
    assert sorted(await new_trip_users(ctx, o["id"])) == ["u-d2", "u-d3"]


async def test_capacity_checked_at_consume_time(ctx, farmer, shop):
    o = await new_delivery(ctx["client"], farmer, shop)
    await set_driver(ctx, "d1", capacity_kg=1)  # cannot carry 2 bags
    await relay_once(ctx["maker"])
    assert await new_trip_users(ctx, o["id"]) == ["u-d2"]


async def test_stale_offer_skipped_when_trip_taken(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    r = await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    assert r.status_code == 200, r.text
    await relay_once(ctx["maker"])
    assert await new_trip_users(ctx, o["id"]) == []


async def test_stale_offer_skipped_after_driver_deadline(ctx, farmer, shop):
    o = await new_delivery(ctx["client"], farmer, shop)
    async with ctx["maker"]() as s:
        order = await s.get(Order, o["id"])
        order.driver_deadline = datetime.now(timezone.utc) - timedelta(minutes=1)
        await s.commit()
    await relay_once(ctx["maker"])
    assert await new_trip_users(ctx, o["id"]) == []


async def test_release_reoffers_excluding_releasing_driver(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await relay_once(ctx["maker"])
    assert sorted(await new_trip_users(ctx, o["id"])) == ["u-d1", "u-d2"]
    await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    r = await c.post(f"{API}/orders/{o['id']}/driver-release", headers=driver,
                     json={"reason": "breakdown"})
    assert r.status_code == 200 and r.json()["state"] == "awaiting_driver", r.text
    async with ctx["maker"]() as s:
        evs = (await s.execute(select(OutboxEvent).where(
            OutboxEvent.event_type == "trip.offered.v1")
            .order_by(OutboxEvent.id))).scalars().all()
    assert len(evs) == 2
    assert json.loads(evs[1].payload)["exclude_driver_id"] == "d1"
    await relay_once(ctx["maker"])
    # Only d2 is re-alerted; the driver who handed it back is not.
    assert sorted(await new_trip_users(ctx, o["id"])) == ["u-d1", "u-d2", "u-d2"]
