"""Admin village coordinates must be a real non-zero pair (#201).

A village at (0,0) or with a half-point feeds haversine distance for the
delivery fee and nearest-first sorting, so create/patch must reject it.
"""
import pytest

pytestmark = pytest.mark.asyncio

BASE = {"name": "Testville", "name_te": "", "mandal": "Suryapet"}


async def test_create_rejects_zero_or_missing_coordinates(ctx, admin):
    c = ctx["client"]
    for payload in (
        dict(BASE),                                   # omitted -> defaulted 0,0
        dict(BASE, lat=0, lng=0),
        dict(BASE, lat=17.15, lng=0),                 # half-point
        dict(BASE, lat=0, lng=79.62),
    ):
        r = await c.post("/api/v1/admin/villages", headers=admin, json=payload)
        assert r.status_code == 422, (payload, r.text)
    villages = (await c.get("/api/v1/admin/villages", headers=admin)).json()
    assert not any(v["name"] == "Testville" for v in villages)


async def test_create_and_patch_valid_coordinates(ctx, admin):
    c = ctx["client"]
    r = await c.post("/api/v1/admin/villages", headers=admin,
                     json=dict(BASE, lat=17.15, lng=79.62))
    assert r.status_code == 201, r.text
    vid = r.json()["id"]
    # Patching non-coordinate fields without lat/lng still works.
    r = await c.patch(f"/api/v1/admin/villages/{vid}", headers=admin,
                      json={"mandal": "Kodad"})
    assert r.status_code == 200, r.text
    assert r.json()["lat"] == 17.15 and r.json()["lng"] == 79.62
    # A valid pair patch works.
    r = await c.patch(f"/api/v1/admin/villages/{vid}", headers=admin,
                      json={"lat": 17.20, "lng": 79.70})
    assert r.status_code == 200, r.text
    assert r.json()["lat"] == 17.20 and r.json()["lng"] == 79.70


async def test_patch_rejects_half_or_zero_coordinates(ctx, admin):
    c = ctx["client"]
    r = await c.post("/api/v1/admin/villages", headers=admin,
                     json=dict(BASE, lat=17.15, lng=79.62))
    assert r.status_code == 201, r.text
    vid = r.json()["id"]
    for payload in ({"lat": 17.20}, {"lng": 79.70},
                    {"lat": 0, "lng": 0}, {"lat": 17.20, "lng": 0}):
        r = await c.patch(f"/api/v1/admin/villages/{vid}", headers=admin,
                          json=payload)
        assert r.status_code == 422, (payload, r.text)
    villages = (await c.get("/api/v1/admin/villages", headers=admin)).json()
    v = next(v for v in villages if v["id"] == vid)
    assert v["lat"] == 17.15 and v["lng"] == 79.62
