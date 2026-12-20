"""#269: a Google-only farmer gives a contact mobile for delivery calls."""
import pytest

from app import routes
from app.config import settings

pytestmark = pytest.mark.asyncio

ORDER = {"shop_id": "s1", "village_id": "v1", "items": [{"product_id": "p7", "qty": 1}]}


async def google_farmer(c, monkeypatch, sub="g-contact-1"):
    monkeypatch.setattr(settings, "google_client_ids", "test-client-id")
    claims = {"sub": sub, "email": f"{sub}@example.com", "email_verified": "true",
              "name": "Google Farmer", "aud": "test-client-id"}

    async def fake_verify(token):
        return claims
    monkeypatch.setattr(routes, "verify_google_id_token", fake_verify)
    r = await c.post("/api/v1/auth/google", json={"id_token": "t", "role": "farmer"})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["phone"] is None and r.json()["user"]["contact_phone"] is None
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


async def test_delivery_needs_contact_mobile_pickup_does_not(ctx, monkeypatch):
    c = ctx["client"]
    h = await google_farmer(c, monkeypatch)
    r = await c.post("/api/v1/orders", headers=h, json={**ORDER, "fulfilment": "delivery"})
    assert r.status_code == 422 and "contact mobile" in r.text
    r = await c.post("/api/v1/orders", headers=h,
                     json={**ORDER, "fulfilment": "delivery", "contact_phone": "12345"})
    assert r.status_code == 422 and "Invalid contact mobile" in r.text
    r = await c.post("/api/v1/orders", headers=h, json={**ORDER, "fulfilment": "pickup"})
    assert r.status_code == 201, r.text
    # Nothing was saved by the rejected tries.
    assert (await c.get("/api/v1/me", headers=h)).json()["contact_phone"] is None


async def test_contact_mobile_saved_reused_and_given_to_driver(ctx, monkeypatch, shop, driver):
    c = ctx["client"]
    h = await google_farmer(c, monkeypatch, sub="g-contact-2")
    r = await c.post("/api/v1/orders", headers=h,
                     json={**ORDER, "fulfilment": "delivery", "contact_phone": "+91 98480 12345"})
    assert r.status_code == 201, r.text
    o = r.json()
    me = (await c.get("/api/v1/me", headers=h)).json()
    assert me["contact_phone"] == "9848012345" and me["contactPhone"] == "9848012345"
    assert me["phone"] is None  # a contact number, not a login
    # Next delivery order reuses it without asking again.
    again = await c.post("/api/v1/orders", headers=h, json={**ORDER, "fulfilment": "delivery"})
    assert again.status_code == 201, again.text
    # The driver who takes the trip sees the number; an open offer does not.
    await c.post(f"/api/v1/orders/{o['id']}/accept", headers=shop)
    offers = (await c.get("/api/v1/driver/offers", headers=driver)).json()
    assert [x for x in offers if x["id"] == o["id"]][0]["farmer_phone"] == ""
    r = await c.post(f"/api/v1/orders/{o['id']}/driver-accept", headers=driver)
    assert r.status_code == 200, r.text
    assert r.json()["farmer_phone"] == "9848012345"


async def test_phone_login_farmer_unchanged(ctx, farmer):
    c = ctx["client"]
    r = await c.post("/api/v1/orders", headers=farmer,
                     json={**ORDER, "fulfilment": "delivery", "contact_phone": "9848012345"})
    assert r.status_code == 201, r.text
    me = (await c.get("/api/v1/me", headers=farmer)).json()
    assert me["phone"] == "9000000020" and me["contact_phone"] is None


async def test_delete_account_clears_contact_mobile(ctx, monkeypatch):
    c = ctx["client"]
    h = await google_farmer(c, monkeypatch, sub="g-contact-3")
    o = (await c.post("/api/v1/orders", headers=h,
                 json={**ORDER, "fulfilment": "delivery", "contact_phone": "9848012345"})).json()
    # Deletion is blocked while the order is live (#247); cancel first.
    assert (await c.delete("/api/v1/me", headers=h)).status_code == 409
    await c.post(f"/api/v1/orders/{o['id']}/cancel", headers=h)
    assert (await c.delete("/api/v1/me", headers=h)).status_code == 200
    from sqlalchemy import select
    from app.models import User
    async with ctx["maker"]() as s:
        u = (await s.execute(select(User).where(User.google_sub.is_(None), User.is_active == False))).scalars().all()  # noqa
        assert u and all(x.contact_phone is None for x in u)
