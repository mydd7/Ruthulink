import pytest

from app import routes
from app.config import settings
from app.google_auth import GoogleAuthError

pytestmark = pytest.mark.asyncio

REG = {"name": "Test Farmer", "phone": "9876543210", "password": "secret6", "role": "farmer"}


async def test_register_then_login(ctx):
    c = ctx["client"]
    r = await c.post("/api/v1/auth/register", json=REG)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["access_token"] and body["user"]["phone"] == REG["phone"]
    # has_password is a yes/no flag for the apps' Unlink Google button (#264).
    assert body["user"]["has_password"] is True
    flat = str({**body, "user": {k: v for k, v in body["user"].items() if k not in ("has_password", "hasPassword")}})
    assert "password" not in flat.lower()
    r = await c.post("/api/v1/auth/login",
                     json={"phone": REG["phone"], "password": REG["password"], "role": "farmer"})
    assert r.status_code == 200, r.text
    me = await c.get("/api/v1/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"})
    assert me.status_code == 200 and me.json()["name"] == "Test Farmer"


async def test_register_validation_and_duplicate(ctx):
    c = ctx["client"]
    assert (await c.post("/api/v1/auth/register", json={**REG, "password": "123"})).status_code == 422
    assert (await c.post("/api/v1/auth/register", json={**REG, "phone": "123"})).status_code == 422
    assert (await c.post("/api/v1/auth/register", json=REG)).status_code == 201
    dup = await c.post("/api/v1/auth/register", json=REG)
    assert dup.status_code == 409
    # Same phone, different role is a separate account (shop owner).
    shop = await c.post("/api/v1/auth/register", json={**REG, "role": "shop"})
    assert shop.status_code == 201, shop.text


async def test_login_wrong_password_and_rate_limit(ctx):
    c = ctx["client"]
    await c.post("/api/v1/auth/register", json=REG)
    bad = await c.post("/api/v1/auth/login",
                       json={"phone": REG["phone"], "password": "wrong-pass", "role": "farmer"})
    assert bad.status_code == 401
    unknown = await c.post("/api/v1/auth/login",
                           json={"phone": "9876543211", "password": "secret6", "role": "farmer"})
    assert unknown.status_code == 401
    for _ in range(9):
        await c.post("/api/v1/auth/login",
                     json={"phone": REG["phone"], "password": "wrong-pass", "role": "farmer"})
    limited = await c.post("/api/v1/auth/login",
                           json={"phone": REG["phone"], "password": REG["password"], "role": "farmer"})
    assert limited.status_code == 429


async def test_google_unconfigured_503(ctx, monkeypatch):
    monkeypatch.setattr(settings, "google_client_ids", "")
    r = await ctx["client"].post("/api/v1/auth/google", json={"id_token": "x", "role": "farmer"})
    assert r.status_code == 503


async def test_google_login_mocked(ctx, monkeypatch):
    monkeypatch.setattr(settings, "google_client_ids", "test-client-id")
    claims = {"sub": "google-sub-1", "email": "farmer@example.com",
              "email_verified": "true", "name": "Google Farmer", "aud": "test-client-id"}

    async def fake_verify(token):
        if token != "good-token":
            raise GoogleAuthError("Invalid Google ID token")
        return claims

    monkeypatch.setattr(routes, "verify_google_id_token", fake_verify)
    c = ctx["client"]
    assert (await c.post("/api/v1/auth/google",
                         json={"id_token": "bad", "role": "farmer"})).status_code == 401
    r = await c.post("/api/v1/auth/google", json={"id_token": "good-token", "role": "farmer"})
    assert r.status_code == 200, r.text
    user = r.json()["user"]
    assert user["email"] == "farmer@example.com" and user["phone"] is None
    # Second login finds the same user, no duplicate.
    r2 = await c.post("/api/v1/auth/google", json={"id_token": "good-token", "role": "farmer"})
    assert r2.json()["user"]["id"] == user["id"]
