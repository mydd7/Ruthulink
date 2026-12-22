"""#183: registered-shop location honesty.

Register never set location_precision (exact GPS stored as 'mandal'),
no-GPS register landed at (0,0) where the farmer directory overlay
excludes the shop entirely, and PATCH /shops/me accepted half a point
or (0,0) without touching precision.
"""
from datetime import date, timedelta

from app.models import Village
from tests.conftest import login

FUTURE = (date.today() + timedelta(days=365)).isoformat()
BASE = {"name": "Precision Traders", "authorisation_no": "TS-1",
        "authorisation_expiry": FUTURE, "upi_id": "precision@okbank"}


async def test_register_with_gps_is_exact(ctx):
    c = ctx["client"]
    h = await login(c, "9000000181", "shop")
    r = await c.post("/api/v1/shops/register", headers=h,
                     json={**BASE, "lat": 17.1405, "lng": 79.6225})
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["location_precision"] == "exact"
    assert body["lat"] == 17.1405 and body["lng"] == 79.6225


async def test_register_half_point_422(ctx):
    c = ctx["client"]
    h = await login(c, "9000000182", "shop")
    r = await c.post("/api/v1/shops/register", headers=h,
                     json={**BASE, "lat": 17.1405})
    assert r.status_code == 422, r.text


async def test_register_no_gps_falls_back_to_village_centre(ctx):
    c = ctx["client"]
    async with ctx["maker"]() as s:
        s.add(Village(id="v-precision", name="Precisionpur", mandal="Suryapet",
                      lat=17.2, lng=79.7))
        await s.commit()
    h = await login(c, "9000000183", "shop")
    # Explicit (0,0) is not a point either: same village fallback.
    r = await c.post("/api/v1/shops/register", headers=h,
                     json={**BASE, "village_id": "v-precision",
                           "lat": 0, "lng": 0})
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["location_precision"] == "village"
    assert body["lat"] == 17.2 and body["lng"] == 79.7


async def test_register_no_gps_no_village_still_201(ctx):
    c = ctx["client"]
    h = await login(c, "9000000184", "shop")
    r = await c.post("/api/v1/shops/register", headers=h, json=BASE)
    assert r.status_code == 201, r.text
    assert r.json()["lat"] == 0 and r.json()["lng"] == 0


async def test_patch_gps_sets_exact_and_zero_zero_never_wipes(ctx):
    c = ctx["client"]
    h = await login(c, "9000000185", "shop")
    r = await c.post("/api/v1/shops/register", headers=h, json=BASE)
    assert r.status_code == 201, r.text
    # Half a point is rejected.
    r = await c.patch("/api/v1/shops/me", headers=h, json={"lng": 79.6225})
    assert r.status_code == 422, r.text
    # A fresh owner GPS pin becomes exact.
    r = await c.patch("/api/v1/shops/me", headers=h,
                      json={"lat": 17.1405, "lng": 79.6225})
    assert r.status_code == 200, r.text
    assert r.json()["location_precision"] == "exact"
    assert r.json()["lat"] == 17.1405 and r.json()["lng"] == 79.6225
    # (0,0) is rejected (422, #243) and must not wipe pin or precision.
    r = await c.patch("/api/v1/shops/me", headers=h, json={"lat": 0, "lng": 0})
    assert r.status_code == 422, r.text
    r = await c.get("/api/v1/shops/me", headers=h)
    assert r.json()["location_precision"] == "exact"
    assert r.json()["lat"] == 17.1405 and r.json()["lng"] == 79.6225


async def test_register_mandal_centre_is_not_exact(ctx):
    """#446: picking a mandal in the shop app sends the mandal centre
    coordinates; they must stay labelled 'mandal', never an exact pin,
    and the mandal name must be stored."""
    c = ctx["client"]
    h = await login(c, "9000000186", "shop")
    r = await c.post("/api/v1/shops/register", headers=h,
                     json={**BASE, "lat": 17.14, "lng": 79.62,
                           "mandal": "Suryapet",
                           "location_precision": "mandal"})
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["location_precision"] == "mandal"
    assert body["mandal"] == "Suryapet"
    assert body["lat"] == 17.14 and body["lng"] == 79.62


async def test_register_gps_keeps_mandal_name(ctx):
    c = ctx["client"]
    h = await login(c, "9000000187", "shop")
    r = await c.post("/api/v1/shops/register", headers=h,
                     json={**BASE, "lat": 17.1405, "lng": 79.6225,
                           "mandal": "Suryapet",
                           "location_precision": "exact"})
    assert r.status_code == 201, r.text
    assert r.json()["location_precision"] == "exact"
    assert r.json()["mandal"] == "Suryapet"


async def test_register_invalid_precision_422(ctx):
    c = ctx["client"]
    h = await login(c, "9000000188", "shop")
    r = await c.post("/api/v1/shops/register", headers=h,
                     json={**BASE, "lat": 17.14, "lng": 79.62,
                           "location_precision": "street"})
    assert r.status_code == 422, r.text
