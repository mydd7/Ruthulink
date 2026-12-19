"""Shop claim flow: an owner claims an existing unclaimed directory listing
(the 272 seeded Suryapet shops) instead of registering a duplicate."""
import asyncio
from datetime import date, timedelta

from app.models import Shop
from tests.conftest import login

FUTURE = (date.today() + timedelta(days=365)).isoformat()
PAST = (date.today() - timedelta(days=1)).isoformat()

CLAIM = {
    "authorisation_no": "TS-SRY-2026-001",
    "authorisation_expiry": FUTURE,
    "upi_id": "claimshop@okbank",
    "opening_hours": "7:00 AM – 9:00 PM",
    "open_hour": 7,
    "close_hour": 21,
    "lat": 17.1405,
    "lng": 79.6225,
}


async def add_directory_shop(ctx, sid="rl-test-1"):
    async with ctx["maker"]() as s:
        s.add(Shop(id=sid, owner_id=None, name="Claim Test Fertilisers",
                   mandal="Suryapet", address="Main Road", status="pending",
                   claimed=False, location_precision="mandal",
                   lat=17.14, lng=79.62, source="test"))
        await s.commit()
    return sid


async def new_shop_user(client, phone):
    r = await client.post("/api/v1/auth/register", json={
        "name": "Claim Owner", "phone": phone,
        "password": "secret6", "role": "shop"})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


async def test_claim_happy_path_stays_pending(ctx):
    c = ctx["client"]
    sid = await add_directory_shop(ctx)
    h = await new_shop_user(c, "9876500001")
    r = await c.post(f"/api/v1/shops/{sid}/claim", headers=h, json=CLAIM)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["claimed"] is True
    assert body["status"] == "pending" and body["approved"] is False
    assert body["authorisation_no"] == CLAIM["authorisation_no"]
    assert body["upi_id"] == CLAIM["upi_id"]
    assert body["location_precision"] == "exact"
    assert body["lat"] == CLAIM["lat"] and body["lng"] == CLAIM["lng"]
    # It is now the owner's shop profile.
    me = await c.get("/api/v1/shops/me", headers=h)
    assert me.status_code == 200 and me.json()["id"] == sid


async def test_second_claim_409_and_owner_cannot_claim_another(ctx):
    c = ctx["client"]
    sid = await add_directory_shop(ctx)
    other = await add_directory_shop(ctx, "rl-test-2")
    h1 = await new_shop_user(c, "9876500002")
    h2 = await new_shop_user(c, "9876500003")
    assert (await c.post(f"/api/v1/shops/{sid}/claim", headers=h1, json=CLAIM)).status_code == 200
    # Another owner claiming the same listing loses.
    r = await c.post(f"/api/v1/shops/{sid}/claim", headers=h2, json=CLAIM)
    assert r.status_code == 409, r.text
    # The winner cannot claim a second shop (one shop per owner).
    r = await c.post(f"/api/v1/shops/{other}/claim", headers=h1, json=CLAIM)
    assert r.status_code == 409, r.text


async def test_concurrent_claims_exactly_one_wins(ctx):
    c = ctx["client"]
    sid = await add_directory_shop(ctx)
    h1 = await new_shop_user(c, "9876500004")
    h2 = await new_shop_user(c, "9876500005")
    results = await asyncio.gather(
        c.post(f"/api/v1/shops/{sid}/claim", headers=h1, json=CLAIM),
        c.post(f"/api/v1/shops/{sid}/claim", headers=h2, json=CLAIM),
    )
    assert sorted(r.status_code for r in results) == [200, 409]


async def test_claim_rejects_non_shop_role_and_unknown_shop(ctx, farmer):
    c = ctx["client"]
    sid = await add_directory_shop(ctx)
    r = await c.post(f"/api/v1/shops/{sid}/claim", headers=farmer, json=CLAIM)
    assert r.status_code == 403, r.text
    h = await new_shop_user(c, "9876500006")
    r = await c.post("/api/v1/shops/no-such-shop/claim", headers=h, json=CLAIM)
    assert r.status_code == 404, r.text


async def test_claim_expired_licence_rejected(ctx):
    c = ctx["client"]
    sid = await add_directory_shop(ctx)
    h = await new_shop_user(c, "9876500007")
    r = await c.post(f"/api/v1/shops/{sid}/claim", headers=h,
                     json={**CLAIM, "authorisation_expiry": PAST})
    assert r.status_code == 422, r.text
    # Still unclaimed afterwards.
    directory = (await c.get("/api/v1/shops/directory?limit=500")).json()
    row = next(s for s in directory if s["id"] == sid)
    assert row["claimed"] is False


async def test_claimed_shop_orderable_only_after_approval_and_stock(ctx, farmer, admin):
    c = ctx["client"]
    sid = await add_directory_shop(ctx)
    h = await new_shop_user(c, "9876500008")
    assert (await c.post(f"/api/v1/shops/{sid}/claim", headers=h, json=CLAIM)).status_code == 200
    order = {"shop_id": sid, "fulfilment": "pickup", "village_id": "v1",
             "items": [{"product_id": "p7", "qty": 1}]}
    # Claimed but pending: not orderable.
    r = await c.post("/api/v1/orders", headers=farmer, json=order)
    assert r.status_code == 404, r.text
    # Stock can be set while pending; still not orderable until approval.
    r = await c.put("/api/v1/shops/me/stock/p7", headers=h,
                    json={"qty": 10, "price_paise": 88000, "out_of_stock": False})
    assert r.status_code == 200, r.text
    r = await c.post("/api/v1/orders", headers=farmer, json=order)
    assert r.status_code == 404, r.text
    # Admin approves (licence valid) -> orderable.
    r = await c.post(f"/api/v1/admin/shops/{sid}/approve", headers=admin)
    assert r.status_code == 200, r.text
    r = await c.post("/api/v1/orders", headers=farmer, json=order)
    assert r.status_code == 201, r.text
