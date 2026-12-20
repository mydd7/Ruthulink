"""Google sign-in: linking to an existing account, admin only via a linked
account, contact phone for Google-only drivers (#264)."""
from datetime import date, timedelta

import pytest

from app import routes
from app.config import settings
from app.google_auth import GoogleAuthError

from .conftest import login

pytestmark = pytest.mark.asyncio

PHOTO = "/api/v1/files/0b7c6e2e-1111-4a2b-9c3d-123456789abc?token=1798000000.abcdef0123456789abcdef0123456789"

ACCOUNTS = {
    "tok-a": {"sub": "g-a", "email": "a@example.com", "email_verified": "true", "name": "A"},
    "tok-b": {"sub": "g-b", "email": "b@example.com", "email_verified": "true", "name": "B"},
    "tok-admin": {"sub": "g-admin", "email": "boss@example.com", "email_verified": "true", "name": "Boss"},
}


@pytest.fixture
def google(monkeypatch):
    monkeypatch.setattr(settings, "google_client_ids", "test-client-id")

    async def fake_verify(token):
        if token not in ACCOUNTS:
            raise GoogleAuthError("Invalid Google ID token")
        return dict(ACCOUNTS[token])
    monkeypatch.setattr(routes, "verify_google_id_token", fake_verify)


def bearer(r):
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


async def register(c, phone, role="farmer", password="secret6"):
    r = await c.post("/api/v1/auth/register", json={
        "name": "Person", "phone": phone, "password": password, "role": role})
    assert r.status_code == 201, r.text
    return bearer(r)


async def test_link_then_google_login_reaches_same_account(ctx, google):
    c = ctx["client"]
    h = await register(c, "9876500001")
    me = (await c.get("/api/v1/me", headers=h)).json()
    assert me["google_linked"] is False and me["has_password"] is True
    r = await c.post("/api/v1/me/google", headers=h, json={"id_token": "tok-a"})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["google_linked"] is True
    assert "g-a" not in r.text  # the Google subject never leaves the server
    g = await c.post("/api/v1/auth/google", json={"id_token": "tok-a", "role": "farmer"})
    assert g.status_code == 200, g.text
    assert g.json()["user"]["id"] == me["id"]
    assert g.json()["user"]["phone"] == "9876500001"


async def test_link_conflicts(ctx, google):
    c = ctx["client"]
    h1 = await register(c, "9876500002")
    h2 = await register(c, "9876500003")
    assert (await c.post("/api/v1/me/google", headers=h1, json={"id_token": "tok-a"})).status_code == 200
    # Same Google account cannot be linked to a second account of the same role.
    assert (await c.post("/api/v1/me/google", headers=h2, json={"id_token": "tok-a"})).status_code == 409
    # This account already has a different Google account.
    assert (await c.post("/api/v1/me/google", headers=h1, json={"id_token": "tok-b"})).status_code == 409
    # Linking the same one again is a no-op.
    assert (await c.post("/api/v1/me/google", headers=h1, json={"id_token": "tok-a"})).status_code == 200
    # Bad token is rejected without linking.
    bad = await c.post("/api/v1/me/google", headers=h2, json={"id_token": "forged"})
    assert bad.status_code == 401
    assert (await c.get("/api/v1/me", headers=h2)).json()["google_linked"] is False


async def test_link_needs_sign_in_and_config(ctx, google, monkeypatch):
    c = ctx["client"]
    assert (await c.post("/api/v1/me/google", json={"id_token": "tok-a"})).status_code == 401
    h = await register(c, "9876500004")
    monkeypatch.setattr(settings, "google_client_ids", "")
    assert (await c.post("/api/v1/me/google", headers=h, json={"id_token": "tok-a"})).status_code == 503


async def test_unlink_keeps_a_way_to_sign_in(ctx, google):
    c = ctx["client"]
    h = await register(c, "9876500005")
    await c.post("/api/v1/me/google", headers=h, json={"id_token": "tok-a"})
    r = await c.delete("/api/v1/me/google", headers=h)
    assert r.status_code == 200 and r.json()["user"]["google_linked"] is False
    # Google now makes a separate account, not this one.
    g = await c.post("/api/v1/auth/google", json={"id_token": "tok-a", "role": "farmer"})
    assert g.json()["user"]["phone"] is None
    # A Google-only account has no password, so it cannot unlink itself.
    gh = bearer(g)
    assert (await c.delete("/api/v1/me/google", headers=gh)).status_code == 409
    assert (await c.get("/api/v1/me", headers=gh)).json()["google_linked"] is True


async def test_google_never_creates_or_links_an_admin(ctx, google):
    c = ctx["client"]
    # No linked admin: refused, nothing created.
    r = await c.post("/api/v1/auth/google", json={"id_token": "tok-admin", "role": "admin"})
    assert r.status_code == 403
    # A farmer linked to this Google account does not make it an admin either.
    h = await register(c, "9876500006")
    await c.post("/api/v1/me/google", headers=h, json={"id_token": "tok-admin"})
    assert (await c.post("/api/v1/auth/google",
                         json={"id_token": "tok-admin", "role": "admin"})).status_code == 403


async def test_linked_admin_can_use_google_only_while_in_admin_phones(ctx, google, monkeypatch):
    c = ctx["client"]
    ah = await login(c, "9000000099", "admin")
    assert (await c.post("/api/v1/me/google", headers=ah, json={"id_token": "tok-admin"})).status_code == 200
    r = await c.post("/api/v1/auth/google", json={"id_token": "tok-admin", "role": "admin"})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["role"] == "admin"
    # Removed from ADMIN_PHONES: the linked Google account stops working too.
    monkeypatch.setattr(settings, "admin_phones", "9000000098")
    r = await c.post("/api/v1/auth/google", json={"id_token": "tok-admin", "role": "admin"})
    assert r.status_code == 403


async def test_admin_not_linked_by_email(ctx, google):
    c = ctx["client"]
    ah = await login(c, "9000000099", "admin")
    # Give the admin row the Google email without linking the subject.
    from app.models import User
    from sqlalchemy import select
    async with ctx["maker"]() as s:
        u = (await s.execute(select(User).where(User.phone == "9000000099", User.role == "admin"))).scalars().first()
        u.email = "boss@example.com"; await s.commit()
    assert ah
    r = await c.post("/api/v1/auth/google", json={"id_token": "tok-admin", "role": "admin"})
    assert r.status_code == 403


async def test_inactive_linked_account_is_not_bypassed(ctx, google):
    c = ctx["client"]
    h = await register(c, "9876500007")
    await c.post("/api/v1/me/google", headers=h, json={"id_token": "tok-b"})
    from app.models import User
    from sqlalchemy import select
    async with ctx["maker"]() as s:
        u = (await s.execute(select(User).where(User.phone == "9876500007"))).scalars().first()
        u.is_active = False; await s.commit()
    r = await c.post("/api/v1/auth/google", json={"id_token": "tok-b", "role": "farmer"})
    assert r.status_code == 401


async def test_google_only_driver_must_give_contact_phone(ctx, google):
    c = ctx["client"]
    g = await c.post("/api/v1/auth/google", json={"id_token": "tok-a", "role": "driver"})
    gh = bearer(g)
    body = {"name": "Ravi", "vehicle_type": "Mini truck", "capacity_kg": 750, "village_id": "v1",
            "vehicle_number": "TS 29 AB 1234", "licence_number": "TS2920200001234",
            "licence_expiry": (date.today() + timedelta(days=400)).isoformat(),
            "licence_photo_url": PHOTO}
    r = await c.post("/api/v1/drivers/register", headers=gh, json=body)
    assert r.status_code == 422 and "mobile" in r.text.lower()
    r = await c.post("/api/v1/drivers/register", headers=gh, json={**body, "phone": "12345"})
    assert r.status_code == 422
    r = await c.post("/api/v1/drivers/register", headers=gh, json={**body, "phone": "+91 98765 00008"})
    assert r.status_code == 201, r.text
    assert r.json()["phone"] == "9876500008"
    # Still a contact number only: it is not a login for that phone.
    assert (await c.get("/api/v1/me", headers=gh)).json()["phone"] is None
