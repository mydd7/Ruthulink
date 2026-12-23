"""#237: licence expiry was checked only at register/approve, so an approved
driver could receive offers and accept trips forever on an expired licence."""
from datetime import date, timedelta
import pytest
from app.models import Driver, Order
from app.services import driver_licence_expired, ist_today

pytestmark = pytest.mark.asyncio
API = "/api/v1"


async def set_expiry(ctx, expiry):
    async with ctx["maker"]() as s:
        d = await s.get(Driver, "d1")
        d.licence_expiry = expiry
        await s.commit()


async def test_licence_expired_helper():
    # The helper compares against India's date (#191); date.today() on a UTC
    # runner is a day behind between 00:00 and 05:29 IST, so use the same clock.
    today = ist_today()
    class D: licence_expiry = None
    assert driver_licence_expired(D()) is False  # legacy/demo row, no expiry stored
    D.licence_expiry = today
    assert driver_licence_expired(D()) is False  # valid through the expiry date
    D.licence_expiry = today - timedelta(days=1)
    assert driver_licence_expired(D()) is True


async def test_expired_licence_driver_gets_no_offers_and_cannot_accept(ctx, farmer, shop, driver):
    c = ctx["client"]
    r = await c.post(f"{API}/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": "delivery", "village_id": "v2",
        "items": [{"product_id": "p7", "qty": 1}]})
    assert r.status_code == 201, r.text
    o = r.json()
    r = await c.post(f"{API}/orders/{o['id']}/accept", headers=shop)
    assert r.json()["state"] == "awaiting_driver", r.text

    await set_expiry(ctx, date.today() - timedelta(days=1))
    r = await c.get(f"{API}/driver/offers", headers=driver)
    assert r.status_code == 403 and "expired" in r.text
    r = await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    assert r.status_code == 403 and "expired" in r.text
    async with ctx["maker"]() as s:
        order = await s.get(Order, o["id"])
        assert order.state == "awaiting_driver" and order.driver_id is None

    # Renewed licence: offers and accept work again.
    await set_expiry(ctx, date.today() + timedelta(days=365))
    offers = (await c.get(f"{API}/driver/offers", headers=driver)).json()
    assert any(x["id"] == o["id"] for x in offers)
    r = await c.post(f"{API}/orders/{o['id']}/driver-accept", headers=driver)
    assert r.status_code == 200, r.text
