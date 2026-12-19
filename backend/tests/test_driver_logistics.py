"""Driver app logistics fixes: navigation data, offers, alerts, hand-back,
failed delivery and return, bag check, fee record, load, verification."""
from datetime import date, timedelta
import pytest
from sqlalchemy import select
from tests.conftest import login
from app.models import Driver, Notification, Order, ShopStock
from app.config import settings

pytestmark = pytest.mark.asyncio
API = "/api/v1"


async def new_delivery(c, farmer, shop, qty=2, product="p7", village="v2", **extra):
    r = await c.post(f"{API}/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": "delivery", "village_id": village,
        "items": [{"product_id": product, "qty": qty}], **extra})
    assert r.status_code == 201, r.text
    o = r.json()
    r = await c.post(f"{API}/orders/{o['id']}/accept", headers=shop)
    assert r.json()["state"] == "awaiting_driver", r.text
    return o


async def to_out_for_delivery(c, o, farmer, shop, driver):
    r = await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    assert r.status_code == 200, r.text
    assert (await c.post(f"{API}/orders/{o['id']}/pay", headers=farmer, json={"method": "upi"})).status_code == 200
    await c.post(f"{API}/orders/{o['id']}/confirm-payment", headers=shop)
    await c.post(f"{API}/orders/{o['id']}/ready", headers=shop, json={})
    r = await c.post(f"{API}/orders/{o['id']}/collect", headers=shop, json={"code": o["pickup_code"]})
    assert r.json()["state"] == "out_for_delivery", r.text


async def set_driver(ctx, driver_id, **fields):
    async with ctx["maker"]() as s:
        d = await s.get(Driver, driver_id)
        for k, v in fields.items(): setattr(d, k, v)
        await s.commit()


async def test_drop_point_and_distance(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    offers = (await c.get(f"{API}/driver/offers", headers=driver)).json()
    offer = next(x for x in offers if x["id"] == o["id"])
    # Offers carry the shop pin and a real distance, never the farmer's pin.
    assert offer["shop_lat"] and offer["distance_km"] > 0
    assert offer["drop_lat"] is None
    await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    mine = (await c.get(f"{API}/orders/{o['id']}", headers=driver)).json()
    assert mine["drop_lat"] == 17.14 and mine["drop_lng"] == 78.44  # v2 centre


async def test_farmer_pin_is_drop_point(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop, drop_lat=17.2, drop_lng=78.5)
    await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    mine = (await c.get(f"{API}/orders/{o['id']}", headers=driver)).json()
    assert (mine["drop_lat"], mine["drop_lng"]) == (17.2, 78.5)


async def test_offline_driver_gets_no_offers_and_cannot_accept(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await set_driver(ctx, "d1", is_online=False)
    assert (await c.get(f"{API}/driver/offers", headers=driver)).json() == []
    r = await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    assert r.status_code == 409 and "online" in r.text


async def test_radius_filters_offers(ctx, farmer, shop, driver, monkeypatch):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await set_driver(ctx, "d1", village_id="v5")  # ~10 km from the shop
    monkeypatch.setattr(settings, "driver_offer_radius_km", 1.0)
    assert all(x["id"] != o["id"] for x in (await c.get(f"{API}/driver/offers", headers=driver)).json())
    r = await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    assert r.status_code == 403
    monkeypatch.setattr(settings, "driver_offer_radius_km", 50.0)
    assert any(x["id"] == o["id"] for x in (await c.get(f"{API}/driver/offers", headers=driver)).json())


async def test_new_trip_alert_goes_to_online_drivers_only(ctx, farmer, shop):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    async with ctx["maker"]() as s:
        rows = (await s.execute(select(Notification).where(
            Notification.order_id == o["id"], Notification.title == "New trip"))).scalars().all()
        users = {n.user_id for n in rows}
    assert users == {"u-d1", "u-d2"}  # d3 is offline


async def test_release_and_reassign_keeps_paid_state(ctx, farmer, shop, driver, admin):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    await c.post(f"{API}/orders/{o['id']}/pay", headers=farmer, json={"method": "upi"})
    await c.post(f"{API}/orders/{o['id']}/confirm-payment", headers=shop)
    assert (await c.post(f"{API}/orders/{o['id']}/driver-release", headers=driver, json={})).status_code == 422
    r = await c.post(f"{API}/orders/{o['id']}/driver-release", headers=driver, json={"reason": "breakdown"})
    assert r.status_code == 200 and r.json()["state"] == "awaiting_driver", r.text
    # Another driver takes it and it goes straight back to paid.
    other = await login(c, "9000000012", "driver")
    r = await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=other)
    assert r.json()["state"] == "paid", r.text
    # Admin can take a stuck trip off a driver too.
    r = await c.post(f"{API}/admin/orders/{o['id']}/release-driver", headers=admin, json={"reason": "stuck"})
    assert r.json()["state"] == "awaiting_driver" and r.json()["driver_id"] is None
    # Not after pickup.
    await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    await c.post(f"{API}/orders/{o['id']}/ready", headers=shop, json={})
    await c.post(f"{API}/orders/{o['id']}/collect", headers=shop, json={"code": o["pickup_code"]})
    r = await c.post(f"{API}/orders/{o['id']}/driver-release", headers=driver, json={"reason": "x"})
    assert r.status_code == 409


async def test_failed_delivery_returns_stock(ctx, farmer, shop, driver, monkeypatch):
    c = ctx["client"]
    async with ctx["maker"]() as s:
        before = (await s.execute(select(ShopStock).where(
            ShopStock.shop_id == "s1", ShopStock.product_id == "p7"))).scalars().first().qty
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    r = await c.post(f"{API}/orders/{o['id']}/return-start", headers=driver)
    assert r.status_code == 409  # must report first
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver,
                     json={"kind": "farmer_unavailable", "photo_url": "/api/v1/files/x"})
    assert r.json()["report_kind"] == "farmer_unavailable" and r.json()["report_at"]
    # Shop and farmer can see the report now.
    seen = (await c.get(f"{API}/orders/{o['id']}", headers=shop)).json()
    assert seen["report_kind"] == "farmer_unavailable"
    r = await c.post(f"{API}/orders/{o['id']}/return-start", headers=driver)
    assert r.status_code == 409 and "Wait" in r.text
    monkeypatch.setattr(settings, "return_wait_minutes", 0)
    r = await c.post(f"{API}/orders/{o['id']}/return-start", headers=driver)
    assert r.json()["state"] == "returning", r.text
    r = await c.post(f"{API}/orders/{o['id']}/confirm-return", headers=shop)
    assert r.json()["state"] == "returned", r.text
    async with ctx["maker"]() as s:
        after = (await s.execute(select(ShopStock).where(
            ShopStock.shop_id == "s1", ShopStock.product_id == "p7"))).scalars().first().qty
    assert after == before


async def test_report_kinds(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver, json={"kind": "farmer_unavailable"})
    assert r.status_code == 409  # only at the drop point
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver, json={"kind": "bag_mismatch"})
    assert r.status_code == 200
    assert (await c.post(f"{API}/orders/{o['id']}/report", headers=driver, json={"kind": "nope"})).status_code == 422


async def test_bag_check(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop, qty=3)
    await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    await c.post(f"{API}/orders/{o['id']}/pay", headers=farmer, json={"method": "upi"})
    await c.post(f"{API}/orders/{o['id']}/confirm-payment", headers=shop)
    r = await c.post(f"{API}/orders/{o['id']}/loaded", headers=driver, json={"bags_counted": 2})
    assert r.status_code == 422 and "does not match" in r.text
    r = await c.post(f"{API}/orders/{o['id']}/loaded", headers=driver, json={"bags_counted": 3, "photo_url": "p"})
    assert r.status_code == 200 and r.json()["loaded_at"]


async def test_fee_received_after_delivery_syncs(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    r = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver, json={"otp": o["delivery_otp"]})
    assert r.json()["fee_received"] is False
    r = await c.post(f"{API}/orders/{o['id']}/fee-received", headers=driver, json={"method": "upi"})
    assert r.json()["fee_received"] is True and r.json()["fee_method"] == "upi"
    bad = await c.post(f"{API}/orders/{o['id']}/fee-received", headers=driver, json={"method": "card"})
    assert bad.status_code == 422


async def test_load_counts_across_active_trips(ctx, farmer, shop):
    c = ctx["client"]
    d2 = await login(c, "9000000012", "driver")  # 750 kg
    a = await new_delivery(c, farmer, shop, qty=20)  # 500 kg
    b = await new_delivery(c, farmer, shop, qty=12)  # 300 kg
    assert (await c.post(f"{API}/orders/{a['id']}/driver-accept", headers=d2)).status_code == 200
    offers = (await c.get(f"{API}/driver/offers", headers=d2)).json()
    assert next(x for x in offers if x["id"] == b["id"])["capacity_fits"] is False
    r = await c.post(f"{API}/orders/{b['id']}/driver-accept", headers=d2)
    assert r.status_code == 422 and "already accepted" in r.text


async def test_driver_registration_needs_verification_details(ctx):
    c = ctx["client"]
    new = await login(c, "9000000044", "driver")
    base = {"name": "Ravi", "vehicle_type": "Mini truck", "capacity_kg": 750, "village_id": "v1",
            "vehicle_number": "TS 29 AB 1234", "licence_number": "TS2920200001234",
            "licence_expiry": (date.today() + timedelta(days=400)).isoformat(),
            "licence_photo_url": "/api/v1/files/abc?token=x"}
    for field, bad in [("vehicle_number", ""), ("licence_number", ""), ("licence_photo_url", None),
                       ("village_id", None), ("licence_expiry", "2020-01-01")]:
        r = await c.post(f"{API}/drivers/register", headers=new, json={**base, field: bad})
        assert r.status_code == 422, (field, r.text)
    r = await c.post(f"{API}/drivers/register", headers=new, json=base)
    assert r.status_code == 201, r.text
    assert r.json()["vehicle_number"] == "TS29AB1234"
