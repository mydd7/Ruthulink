"""Driver app logistics fixes: navigation data, offers, alerts, hand-back,
failed delivery and return, bag check, fee record, load, verification."""
from datetime import date, timedelta
import pytest
from sqlalchemy import select
from tests.conftest import login
from app.models import AuditLog, Driver, Notification, Order, ShopStock, User
from app import services
from app.events import relay_once
from app.config import settings

pytestmark = pytest.mark.asyncio
API = "/api/v1"
PHOTO = "/api/v1/files/0b7c6e2e-1111-4a2b-9c3d-123456789abc?token=1798000000.abcdef0123456789abcdef0123456789"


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
    await relay_once(ctx["maker"])  # trip.offered.v1 fan-out (#82)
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
                     json={"kind": "farmer_unavailable", "photo_url": PHOTO})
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


async def test_return_after_follows_server_wait(ctx, farmer, shop, driver, monkeypatch):
    from datetime import datetime
    c = ctx["client"]
    monkeypatch.setattr(settings, "return_wait_minutes", 25)
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    before = (await c.get(f"{API}/orders/{o['id']}", headers=driver)).json()
    assert before["return_after"] is None and before["returnAfter"] is None
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver,
                     json={"kind": "farmer_unavailable", "photo_url": PHOTO})
    body = r.json()
    gap = datetime.fromisoformat(body["return_after"]) - datetime.fromisoformat(body["report_at"])
    assert gap == timedelta(minutes=25)
    assert body["returnAfter"] == body["return_after"]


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
    r = await c.post(f"{API}/orders/{o['id']}/loaded", headers=driver, json={"bags_counted": 3, "photo_url": PHOTO})
    assert r.status_code == 200 and r.json()["loaded_at"]
    # The bag-check photo is proof for a bag-count dispute: every party to
    # the order (and admin) must be able to see it, like the bill photo.
    assert r.json()["loading_photo_url"] == PHOTO
    assert r.json()["loadingPhotoUrl"] == PHOTO
    for headers in (farmer, shop):
        seen = (await c.get(f"{API}/orders/{o['id']}", headers=headers)).json()
        assert seen["loading_photo_url"] == PHOTO
    # A photo-less re-check must not wipe the stored proof.
    r = await c.post(f"{API}/orders/{o['id']}/loaded", headers=driver, json={"bags_counted": 3})
    assert r.status_code == 200 and r.json()["loading_photo_url"] == PHOTO
    # Unassigned drivers browsing offers (and the default redacted view)
    # never get the proof photo.
    from app.serializers import order_out
    bare = Order(id="x", loading_photo_url=PHOTO)
    assert order_out(bare, viewer="driver_offer")["loading_photo_url"] is None
    assert order_out(bare)["loading_photo_url"] is None
    assert order_out(bare, viewer="admin")["loading_photo_url"] == PHOTO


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
            "licence_photo_url": PHOTO}
    for field, bad in [("vehicle_number", ""), ("licence_number", ""), ("licence_photo_url", None),
                       ("village_id", None), ("licence_expiry", "2020-01-01")]:
        r = await c.post(f"{API}/drivers/register", headers=new, json={**base, field: bad})
        assert r.status_code == 422, (field, r.text)
    r = await c.post(f"{API}/drivers/register", headers=new, json=base)
    assert r.status_code == 201, r.text
    assert r.json()["vehicle_number"] == "TS29AB1234"


async def test_photo_urls_must_be_our_uploads(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver,
                     json={"kind": "bag_mismatch", "photo_url": "https://evil.example/x.png"})
    assert r.status_code == 422


async def test_driver_cannot_deliver_own_order(ctx, shop):
    c = ctx["client"]
    # Same phone as farmer and as an approved, online driver.
    me_farmer = await login(c, "9000000077", "farmer")
    me_driver = await login(c, "9000000077", "driver")
    async with ctx["maker"]() as s:
        u = (await s.execute(select(User).where(User.phone == "9000000077", User.role == "driver"))).scalars().first()
        s.add(Driver(id="d77", user_id=u.id, name="Self", phone="9000000077", vehicle_type="Mini truck",
                     capacity_kg=1000, is_online=True, status="approved", village_id="v1"))
        await s.commit()
    o = await new_delivery(c, me_farmer, shop)
    offers = (await c.get(f"{API}/driver/offers", headers=me_driver)).json()
    assert all(x["id"] != o["id"] for x in offers)
    r = await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=me_driver)
    assert r.status_code == 403 and "own order" in r.text
    await relay_once(ctx["maker"])  # trip.offered.v1 fan-out (#82)
    async with ctx["maker"]() as s:
        alerted = (await s.execute(select(Notification).where(
            Notification.order_id == o["id"], Notification.title == "New trip",
            Notification.user_id == u.id))).scalars().all()
    assert alerted == []


async def test_pushes_go_out_after_commit_in_one_batch(ctx, farmer, shop, monkeypatch):
    c = ctx["client"]
    sent = []
    async def fake_send(messages): sent.append(list(messages))
    monkeypatch.setattr(services, "send_push_batch", fake_send)
    async with ctx["maker"]() as s:
        for uid in ("u-d1", "u-d2"):
            (await s.get(User, uid)).push_token = f"ExponentPushToken[{uid}]"
        await s.commit()
    o = await new_delivery(c, farmer, shop)
    await relay_once(ctx["maker"])  # trip.offered.v1 fan-out (#82)
    await services.drain_pushes()
    trips = [m for batch in sent for m in batch if m["data"].get("kind") == "trip_offer"]
    assert {m["to"] for m in trips} == {"ExponentPushToken[u-d1]", "ExponentPushToken[u-d2]"}
    assert all(m["sound"] == "default" and m["channelId"] == "trips" for m in trips)
    assert any(len(batch) >= 2 for batch in sent)  # batched, not one request per driver
    assert all(m["data"]["order_id"] == o["id"] for m in trips)


async def test_rolled_back_change_sends_no_push(ctx, monkeypatch):
    sent = []
    async def fake_send(messages): sent.append(messages)
    monkeypatch.setattr(services, "send_push_batch", fake_send)
    async with ctx["maker"]() as s:
        (await s.get(User, "u-d1")).push_token = "ExponentPushToken[x]"
        await s.commit()
    async with ctx["maker"]() as s:
        await services.notify(s, "u-d1", "New trip", "test")
        await s.rollback()
    await services.drain_pushes()
    assert sent == []


async def test_switch_to_pickup_records_waived_fee(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    fee = o["delivery_fee_paise"]
    r = await c.post(f"{API}/orders/{o['id']}/switch-to-pickup", headers=farmer)
    assert r.json()["delivery_fee_paise"] == 0
    async with ctx["maker"]() as s:
        rows = (await s.execute(select(AuditLog).where(AuditLog.entity_id == o["id"]))).scalars().all()
    assert any(f"delivery fee {fee} paise waived" in a.detail for a in rows)


async def test_driver_earnings_from_server_records(ctx, farmer, shop, driver, monkeypatch):
    c = ctx["client"]
    # Nothing delivered yet: 7 empty days, today last.
    r = await c.get(f"{API}/drivers/me/earnings", headers=driver)
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body["days"]) == 7 and body["days"][-1]["date"] == body["to"]
    assert body["totals"]["trips"] == 0
    fees = []
    for method in ("cash", "upi", None):
        o = await new_delivery(c, farmer, shop)
        await to_out_for_delivery(c, o, farmer, shop, driver)
        r = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver, json={
            "otp": o["delivery_otp"], "fee_received": method is not None, "fee_method": method})
        assert r.json()["state"] == "delivered", r.text
        fees.append(r.json()["delivery_fee_paise"])
    # One more trip still on the road does not count yet.
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    t = (await c.get(f"{API}/drivers/me/earnings?days=1", headers=driver)).json()
    assert len(t["days"]) == 1
    tot = t["totals"]
    assert tot["trips"] == 3 and tot["earned_paise"] == sum(fees)
    assert tot["cash_paise"] == fees[0] and tot["upi_paise"] == fees[1]
    assert tot["received_paise"] == fees[0] + fees[1] and tot["pending_paise"] == fees[2]
    assert t["days"][0]["earned_paise"] == sum(fees)
    assert (await c.get(f"{API}/drivers/me/earnings?days=0", headers=driver)).status_code == 422
    assert (await c.get(f"{API}/drivers/me/earnings", headers=farmer)).status_code == 403
async def test_driver_location_only_from_assigned_driver_during_trip(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    point = {"lat": 17.14, "lng": 79.62}
    # Before the driver is assigned and paid: no sharing.
    r = await c.post(f"{API}/orders/{o['id']}/driver-location", headers=driver, json=point)
    assert r.status_code == 403  # not their trip yet
    await to_out_for_delivery(c, o, farmer, shop, driver)
    # Farmer and shop can't post a driver position.
    assert (await c.post(f"{API}/orders/{o['id']}/driver-location", headers=farmer, json=point)).status_code == 403
    assert (await c.post(f"{API}/orders/{o['id']}/driver-location", headers=shop, json=point)).status_code == 403
    bad = await c.post(f"{API}/orders/{o['id']}/driver-location", headers=driver, json={"lat": 123, "lng": 79.6})
    assert bad.status_code == 422
    r = await c.post(f"{API}/orders/{o['id']}/driver-location", headers=driver, json=point)
    assert r.status_code == 200 and r.json()["ok"] is True
    # (0,0) is the no-GPS-fix sentinel: rejected, last real point kept (#205).
    zero = await c.post(f"{API}/orders/{o['id']}/driver-location", headers=driver, json={"lat": 0, "lng": 0})
    assert zero.status_code == 422
    seen = (await c.get(f"{API}/orders/{o['id']}", headers=farmer)).json()
    assert seen["driver_location"]["lat"] == 17.14 and seen["driverLocation"]["lng"] == 79.62
    assert seen["driver_location"]["at"]
    assert (await c.get(f"{API}/orders/{o['id']}", headers=shop)).json()["driver_location"]["lat"] == 17.14
    # Once delivered the position is no longer shown, and no new points are taken.
    r = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver, json={"otp": o["delivery_otp"]})
    assert r.json()["state"] == "delivered"
    assert r.json()["driver_location"] is None
    late = await c.post(f"{API}/orders/{o['id']}/driver-location", headers=driver, json=point)
    assert late.status_code == 409


async def test_unassigned_driver_offer_has_no_driver_location(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    offers = (await c.get(f"{API}/driver/offers", headers=driver)).json()
    mine = [x for x in offers if x["id"] == o["id"]]
    assert mine and mine[0]["driver_location"] is None


async def test_support_code_delivers_once_when_farmer_phone_is_off(ctx, farmer, shop, driver, admin):
    from app.models import AuditLog as Audit, Order as OrderModel
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    # No code before the trip is on the road; reason is required; admins only.
    r = await c.post(f"{API}/admin/orders/{o['id']}/delivery-code", headers=admin, json={"reason": "phone off"})
    assert r.status_code == 409
    await to_out_for_delivery(c, o, farmer, shop, driver)
    assert (await c.post(f"{API}/admin/orders/{o['id']}/delivery-code", headers=admin, json={})).status_code == 422
    assert (await c.post(f"{API}/admin/orders/{o['id']}/delivery-code", headers=driver,
                         json={"reason": "phone off"})).status_code == 403
    first = (await c.post(f"{API}/admin/orders/{o['id']}/delivery-code", headers=admin,
                          json={"reason": "farmer phone off, confirmed by call to son"})).json()
    second = (await c.post(f"{API}/admin/orders/{o['id']}/delivery-code", headers=admin,
                           json={"reason": "reissued"})).json()
    assert len(second["code"]) == 6 and second["expires_at"]
    # Only a hash is stored, and the audit never contains the code.
    async with ctx["maker"]() as s:
        row = await s.get(OrderModel, o["id"])
        assert row.support_code_hash and second["code"] not in row.support_code_hash
        logs = (await s.execute(select(Audit).where(Audit.action == "admin.delivery_code_issued"))).scalars().all()
        assert logs and all(second["code"] not in (l.detail or "") for l in logs)
    if first["code"] != second["code"]:
        r = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver, json={"otp": first["code"]})
        assert r.status_code == 422  # the reissue replaced the first code
    r = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver, json={"otp": second["code"]})
    assert r.status_code == 200 and r.json()["state"] == "delivered", r.text
    async with ctx["maker"]() as s:
        row = await s.get(OrderModel, o["id"])
        assert row.support_code_hash is None and row.support_code_expires_at is None
        used = (await s.execute(select(Audit).where(Audit.action == "order.delivered_with_support_code",
                                                    Audit.entity_id == o["id"]))).scalars().all()
        assert len(used) == 1


async def test_expired_support_code_is_refused(ctx, farmer, shop, driver, admin):
    from app.models import Order as OrderModel
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    code = (await c.post(f"{API}/admin/orders/{o['id']}/delivery-code", headers=admin,
                         json={"reason": "phone off"})).json()["code"]
    async with ctx["maker"]() as s:
        row = await s.get(OrderModel, o["id"])
        row.support_code_expires_at = row.support_code_expires_at - timedelta(minutes=31)
        await s.commit()
    r = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver, json={"otp": code})
    assert r.status_code == 422
    # The farmer's own OTP still works.
    r = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver, json={"otp": o["delivery_otp"]})
    assert r.json()["state"] == "delivered"
async def test_admin_live_trips_flags_stuck_and_reports(ctx, farmer, shop, driver, admin):
    from app.models import Order as OrderModel
    c = ctx["client"]
    fresh = await new_delivery(c, farmer, shop)              # awaiting_driver, within deadline
    slow = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, slow, farmer, shop, driver)  # out_for_delivery
    reported = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, reported, farmer, shop, driver)
    await c.post(f"{API}/orders/{reported['id']}/report", headers=driver,
                 json={"kind": "farmer_unavailable", "photo_url": PHOTO})
    pickup = await c.post(f"{API}/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": "pickup", "items": [{"product_id": "p7", "qty": 1}]})
    assert pickup.status_code == 201, pickup.text
    # The "slow" trip has been on the road for 3 hours.
    async with ctx["maker"]() as s:
        o = await s.get(OrderModel, slow["id"])
        o.updated_at = o.updated_at - timedelta(hours=3)
        await s.commit()
    r = await c.get(f"{API}/admin/trips/live", headers=admin)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["thresholds"] == {"pickup_minutes": 60, "delivery_minutes": 120}
    trips = {t["id"]: t for t in body["trips"]}
    assert pickup.json()["id"] not in trips  # pickup orders aren't trips
    assert trips[slow["id"]]["stuck"] is True and trips[slow["id"]]["stuck_reason"] == "delivery_slow"
    assert trips[slow["id"]]["minutes_in_state"] >= 179
    assert trips[fresh["id"]]["stuck"] is False and trips[fresh["id"]]["stuck_reason"] is None
    assert trips[reported["id"]]["has_report"] is True and trips[reported["id"]]["report_kind"] == "farmer_unavailable"
    order = [t["id"] for t in body["trips"]]
    assert order.index(slow["id"]) < order.index(reported["id"]) < order.index(fresh["id"])
    # Delivered trips leave the board; non-admins can't see it.
    await c.post(f"{API}/orders/{slow['id']}/deliver", headers=driver, json={"otp": slow["delivery_otp"]})
    ids = [t["id"] for t in (await c.get(f"{API}/admin/trips/live", headers=admin)).json()["trips"]]
    assert slow["id"] not in ids
    assert (await c.get(f"{API}/admin/trips/live", headers=driver)).status_code == 403


async def test_trip_health_reasons(monkeypatch):
    from datetime import datetime, timezone
    from types import SimpleNamespace
    from app.routes import trip_health
    at = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)
    def order(state, minutes_ago, **kw):
        base = dict(state=state, updated_at=at - timedelta(minutes=minutes_ago), created_at=at,
                    driver_deadline=None, payment_deadline=None, driver_id=None, loaded_at=None)
        base.update(kw)
        return SimpleNamespace(**base)
    assert trip_health(order("awaiting_driver", 40, driver_deadline=at - timedelta(minutes=1)), at)[1] == "no_driver"
    assert trip_health(order("awaiting_driver", 10, driver_deadline=at + timedelta(minutes=20)), at)[1] is None
    assert trip_health(order("awaiting_payment", 70, payment_deadline=at - timedelta(minutes=5)), at)[1] == "not_paid"
    assert trip_health(order("paid", 61, driver_id="d1"), at)[1] == "not_picked_up"
    assert trip_health(order("paid", 61, driver_id="d1", loaded_at=at), at)[1] is None
    assert trip_health(order("paid", 30, driver_id="d1"), at)[1] is None
    assert trip_health(order("returning", 121), at)[1] == "return_slow"
    assert trip_health(order("out_for_delivery", 30), at) == (30, None)


async def test_arriving_alert_once_per_trip(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    r = await c.post(f"{API}/orders/{o['id']}/arriving", headers=driver)
    assert r.status_code == 403  # not their trip yet
    await to_out_for_delivery(c, o, farmer, shop, driver)
    assert (await c.post(f"{API}/orders/{o['id']}/arriving", headers=farmer)).status_code == 403
    r = await c.post(f"{API}/orders/{o['id']}/arriving", headers=driver)
    assert r.json() == {"sent": True, "already_sent": False}
    r = await c.post(f"{API}/orders/{o['id']}/arriving", headers=driver)
    assert r.json() == {"sent": False, "already_sent": True}
    async with ctx["maker"]() as s:
        order = await s.get(Order, o["id"])
        notes = (await s.execute(select(Notification).where(
            Notification.user_id == order.farmer_id, Notification.title == "Driver is close"))).scalars().all()
        assert len(notes) == 1
    await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver, json={"otp": o["delivery_otp"]})
    assert (await c.post(f"{API}/orders/{o['id']}/arriving", headers=driver)).status_code == 409
async def test_new_report_kinds_and_emergency_alerts_admins(ctx, farmer, shop, driver, admin):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    for kind in ("breakdown", "wrong_items", "shop_closed", "road_blocked", "fee_dispute"):
        r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver, json={"kind": kind})
        assert r.status_code == 200 and r.json()["report_kind"] == kind, r.text
    assert (await c.post(f"{API}/orders/{o['id']}/report", headers=driver,
                         json={"kind": "made_up"})).status_code == 422
    await c.post(f"{API}/orders/{o['id']}/driver-location", headers=driver, json={"lat": 17.15, "lng": 79.63})
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver, json={"kind": "emergency"})
    assert r.status_code == 200 and r.json()["report_kind"] == "emergency"
    async with ctx["maker"]() as s:
        admin_ids = (await s.execute(select(User.id).where(User.role == "admin"))).scalars().all()
        notes = (await s.execute(select(Notification).where(
            Notification.user_id.in_(admin_ids), Notification.order_id == o["id"]))).scalars().all()
        assert notes and any("Urgent" in n.title and "17.15000,79.63000" in n.body for n in notes)
        logs = (await s.execute(select(AuditLog).where(AuditLog.action == "order.report",
                                                       AuditLog.entity_id == o["id"]))).scalars().all()
        assert any(l.detail.startswith("emergency at 17.15000,79.63000") for l in logs)
    # Non-urgent kinds don't page the admins.
    async with ctx["maker"]() as s:
        urgent = (await s.execute(select(Notification).where(Notification.title.like("Urgent%")))).scalars().all()
        assert all("emergency" in n.title.lower() or "accident" in n.title.lower() for n in urgent)


async def test_later_report_keeps_farmer_unavailable_and_return_wait(ctx, farmer, shop, driver, monkeypatch):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver,
                     json={"kind": "farmer_unavailable", "photo_url": PHOTO})
    first_at = r.json()["report_at"]
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver, json={"kind": "road_blocked", "note": "flooded"})
    body = r.json()
    assert body["report_kind"] == "farmer_unavailable" and body["report_at"][:26] == first_at[:26]
    assert "Road to the farmer is blocked" in body["report_note"] and "flooded" in body["report_note"]
    monkeypatch.setattr(settings, "return_wait_minutes", 0)
    r = await c.post(f"{API}/orders/{o['id']}/return-start", headers=driver)
    assert r.json()["state"] == "returning", r.text
    # An emergency can still be raised on the way back.
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver, json={"kind": "emergency"})
    assert r.status_code == 200, r.text
    r = await c.post(f"{API}/orders/{o['id']}/report", headers=driver, json={"kind": "breakdown"})
    assert r.status_code == 409
async def test_driver_location_cleared_when_trip_ends(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    await c.post(f"{API}/orders/{o['id']}/driver-location", headers=driver, json={"lat": 17.14, "lng": 79.62})
    async with ctx["maker"]() as s:
        row = await s.get(Order, o["id"])
        assert row.driver_lat == 17.14
    await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver, json={"otp": o["delivery_otp"]})
    async with ctx["maker"]() as s:
        row = await s.get(Order, o["id"])
        assert row.driver_lat is None and row.driver_lng is None and row.driver_location_at is None


async def test_handover_proof_saved_and_shown_to_the_right_people(ctx, farmer, shop, driver, admin):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    r = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver,
                     json={"otp": o["delivery_otp"], "photo_url": PHOTO, "lat": 17.1405, "lng": 78.4402})
    assert r.status_code == 200, r.text
    mine = r.json()
    assert mine["state"] == "delivered" and mine["delivered_at"]
    assert mine["handover_photo_url"] == PHOTO
    assert mine["handover_location"] == {"lat": 17.1405, "lng": 78.4402}
    for who in (farmer, admin):
        seen = (await c.get(f"{API}/orders/{o['id']}", headers=who)).json()
        assert seen["handover_photo_url"] == PHOTO and seen["handover_location"]
    # The shop gets the time but not the photo or the point near the farmer's home.
    at_shop = (await c.get(f"{API}/orders/{o['id']}", headers=shop)).json()
    assert at_shop["delivered_at"] and at_shop["handover_photo_url"] is None and at_shop["handover_location"] is None
    async with ctx["maker"]() as s:
        detail = (await s.execute(select(AuditLog.detail).where(
            AuditLog.entity_id == o["id"], AuditLog.action == "order.delivered"))).scalar_one()
    assert "km from drop point" in detail and "handover photo" in detail


async def test_handover_proof_is_optional_and_checked(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, o, farmer, shop, driver)
    bad = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver,
                       json={"otp": o["delivery_otp"], "photo_url": "https://evil.example/x.png"})
    assert bad.status_code == 422
    bad = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver,
                       json={"otp": o["delivery_otp"], "lat": 95, "lng": 78.4})
    assert bad.status_code == 422
    # Half a point or (0,0) is dropped, and the delivery still goes through.
    r = await c.post(f"{API}/orders/{o['id']}/deliver", headers=driver,
                     json={"otp": o["delivery_otp"], "lat": 0, "lng": 0})
    assert r.status_code == 200, r.text
    assert r.json()["handover_location"] is None and r.json()["handover_photo_url"] is None
    assert r.json()["delivered_at"]


async def test_farmer_rates_driver_from_real_ratings_only(ctx, farmer, shop, driver, admin):
    c = ctx["client"]
    me = (await c.get(f"{API}/drivers/me", headers=driver)).json()
    assert me["rating"] is None and me["rating_count"] == 0  # no seeded rating
    a = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, a, farmer, shop, driver)
    early = await c.post(f"{API}/orders/{a['id']}/rate-driver", headers=farmer, json={"stars": 5})
    assert early.status_code == 409  # only after delivery
    await c.post(f"{API}/orders/{a['id']}/deliver", headers=driver, json={"otp": a["delivery_otp"]})
    assert (await c.post(f"{API}/orders/{a['id']}/rate-driver", headers=shop, json={"stars": 1})).status_code == 403
    assert (await c.post(f"{API}/orders/{a['id']}/rate-driver", headers=farmer, json={"stars": 6})).status_code == 422
    r = await c.post(f"{API}/orders/{a['id']}/rate-driver", headers=farmer, json={"stars": 5})
    assert r.status_code == 200 and r.json()["driver_rating"] == 5
    b = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, b, farmer, shop, driver)
    await c.post(f"{API}/orders/{b['id']}/deliver", headers=driver, json={"otp": b["delivery_otp"]})
    await c.post(f"{API}/orders/{b['id']}/rate-driver", headers=farmer, json={"stars": 2})
    me = (await c.get(f"{API}/drivers/me", headers=driver)).json()
    assert me["rating"] == 3.5 and me["rating_count"] == 2
    # Changing a rating replaces it rather than adding another.
    await c.post(f"{API}/orders/{b['id']}/rate-driver", headers=farmer, json={"stars": 4})
    me = (await c.get(f"{API}/drivers/me", headers=driver)).json()
    assert me["rating"] == 4.5 and me["rating_count"] == 2
    # The driver sees the average, not which farmer gave which stars.
    seen = (await c.get(f"{API}/orders/{b['id']}", headers=driver)).json()
    assert seen["driver_rating"] is None
    # The shop rating is untouched by a driver rating.
    assert (await c.get(f"{API}/orders/{b['id']}", headers=farmer)).json()["rating"] is None


async def test_hard_to_reach_flag_reaches_the_next_driver_only(ctx, farmer, shop, driver, admin):
    c = ctx["client"]
    a = await new_delivery(c, farmer, shop)
    early = await c.post(f"{API}/orders/{a['id']}/driver-accept", headers=driver)
    assert early.status_code == 200
    too_soon = await c.post(f"{API}/orders/{a['id']}/address-flag", headers=driver, json={"kind": "narrow_road"})
    assert too_soon.status_code == 409  # only once at or past the drop point
    await c.post(f"{API}/orders/{a['id']}/pay", headers=farmer, json={"method": "upi"})
    await c.post(f"{API}/orders/{a['id']}/confirm-payment", headers=shop)
    await c.post(f"{API}/orders/{a['id']}/ready", headers=shop, json={})
    await c.post(f"{API}/orders/{a['id']}/collect", headers=shop, json={"code": a["pickup_code"]})
    bad = await c.post(f"{API}/orders/{a['id']}/address-flag", headers=driver, json={"kind": "rude_farmer"})
    assert bad.status_code == 422
    r = await c.post(f"{API}/orders/{a['id']}/address-flag", headers=driver,
                     json={"kind": "narrow_road", "note": "Lane after the temple is too narrow for the trolley"})
    assert r.status_code == 200 and r.json()["address_flag"] == "narrow_road"
    await c.post(f"{API}/orders/{a['id']}/deliver", headers=driver, json={"otp": a["delivery_otp"]})
    # Next order from the same farmer to the same village: the new driver sees the flag.
    d2 = await login(c, "9000000012", "driver")
    b = await new_delivery(c, farmer, shop)
    assert (await c.post(f"{API}/orders/{b['id']}/driver-accept", headers=d2)).status_code == 200
    seen = (await c.get(f"{API}/orders/{b['id']}", headers=d2)).json()
    assert seen["prior_address_flag"]["kind"] == "narrow_road"
    assert "temple" in seen["prior_address_flag"]["note"]
    assert (await c.get(f"{API}/orders/{b['id']}", headers=admin)).json()["prior_address_flag"]
    # Farmer and shop don't get drivers' notes about the farmer's address.
    for who in (farmer, shop):
        assert "prior_address_flag" not in (await c.get(f"{API}/orders/{b['id']}", headers=who)).json()
    # A different village for the same farmer carries no flag.
    other = await new_delivery(c, farmer, shop, village="v1")
    await c.post(f"{API}/orders/{other['id']}/driver-accept", headers=d2)
    assert (await c.get(f"{API}/orders/{other['id']}", headers=d2)).json()["prior_address_flag"] is None


async def test_admin_delivery_stats_from_real_records(ctx, farmer, shop, driver, admin, monkeypatch):
    c = ctx["client"]
    empty = (await c.get(f"{API}/admin/delivery-stats", headers=admin)).json()
    assert empty["orders"] == 0 and empty["failed_rate"] is None
    assert empty["median_minutes_to_accept"] is None  # no samples, no made-up number
    assert (await c.get(f"{API}/admin/delivery-stats", headers=driver)).status_code == 403
    assert (await c.get(f"{API}/admin/delivery-stats?days=0", headers=admin)).status_code == 422
    # One delivered trip.
    a = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, a, farmer, shop, driver)
    await c.post(f"{API}/orders/{a['id']}/deliver", headers=driver, json={"otp": a["delivery_otp"]})
    # One failed delivery: farmer not there, driver returns the bags.
    monkeypatch.setattr(settings, "return_wait_minutes", 0)
    b = await new_delivery(c, farmer, shop)
    await to_out_for_delivery(c, b, farmer, shop, driver)
    await c.post(f"{API}/orders/{b['id']}/report", headers=driver, json={"kind": "farmer_unavailable"})
    r = await c.post(f"{API}/orders/{b['id']}/return-start", headers=driver)
    assert r.status_code == 200, r.text
    stats = (await c.get(f"{API}/admin/delivery-stats", headers=admin)).json()
    assert stats["orders"] == 2 and stats["delivered"] == 1 and stats["failed_deliveries"] == 1
    assert stats["failed_rate"] == 0.5
    assert stats["median_minutes_to_accept"] is not None and stats["median_minutes_to_accept"] >= 0
    assert stats["avg_fee_paise"] == a["delivery_fee_paise"]
    assert stats["avg_km_per_trip"] is not None
    row = stats["drivers"][0]
    assert row["accepted"] == 2 and row["delivered"] == 1 and row["returned"] == 1


async def test_driver_register_capacity_and_admin_approve_licence_bar(ctx, admin):
    """#223: register must not accept capacity 0 that admin approve then
    refuses, and admin approve must not wave through a driver whose licence
    number/photo/expiry are missing (registration requires all three)."""
    c = ctx["client"]
    new = await login(c, "9000000045", "driver")
    base = {"name": "Ravi", "vehicle_type": "Mini truck", "capacity_kg": 750, "village_id": "v1",
            "vehicle_number": "TS 29 AB 1234", "licence_number": "TS2920200001234",
            "licence_expiry": (date.today() + timedelta(days=400)).isoformat(),
            "licence_photo_url": PHOTO}
    r = await c.post(f"{API}/drivers/register", headers=new, json={**base, "capacity_kg": 0})
    assert r.status_code == 422, r.text
    r = await c.post(f"{API}/drivers/register", headers=new, json=base)
    assert r.status_code == 201, r.text
    driver_id = r.json()["id"]
    # Legacy/manual row: licence details wiped after registration.
    async with ctx["maker"]() as s:
        d = await s.get(Driver, driver_id)
        d.licence_number = ""; d.licence_photo_url = None; d.licence_expiry = None
        await s.commit()
    r = await c.post(f"{API}/admin/drivers/{driver_id}/approve", headers=admin)
    assert r.status_code == 409, r.text
    # Complete again -> approves.
    async with ctx["maker"]() as s:
        d = await s.get(Driver, driver_id)
        d.licence_number = "TS2920200001234"; d.licence_photo_url = PHOTO
        d.licence_expiry = date.today() + timedelta(days=400)
        await s.commit()
    r = await c.post(f"{API}/admin/drivers/{driver_id}/approve", headers=admin)
    assert r.status_code == 200 and r.json()["status"] == "approved", r.text
