"""Public shop listings must not silently mix a half GPS point with the
village centre, nor ignore an unknown village_id (every shop then shows
distance 0 in a list presented as nearest-first). Issue #185."""
import pytest


@pytest.mark.asyncio
async def test_half_point_rejected_on_all_listings(ctx):
    c = ctx["client"]
    product = (await c.get("/api/v1/products")).json()[0]
    for path in (f"/api/v1/products/{product['id']}/shops?lat=17.1",
                 f"/api/v1/products/{product['id']}/shops?lng=79.6",
                 "/api/v1/shops/nearby?lat=17.1",
                 "/api/v1/shops/nearby?lng=79.6",
                 "/api/v1/shops/directory?lat=17.1",
                 "/api/v1/shops/directory?lng=79.6"):
        r = await c.get(path)
        assert r.status_code == 422, (path, r.status_code, r.text)


@pytest.mark.asyncio
async def test_unknown_village_rejected_not_silently_ignored(ctx):
    c = ctx["client"]
    product = (await c.get("/api/v1/products")).json()[0]
    for path in (f"/api/v1/products/{product['id']}/shops?village_id=nope",
                 "/api/v1/shops/nearby?village_id=nope"):
        r = await c.get(path)
        assert r.status_code == 422, (path, r.status_code, r.text)


@pytest.mark.asyncio
async def test_complete_pair_and_village_only_still_work(ctx):
    c = ctx["client"]
    village = (await c.get("/api/v1/villages")).json()[0]
    product = (await c.get("/api/v1/products")).json()[0]
    for path in (f"/api/v1/shops/nearby?village_id={village['id']}",
                 f"/api/v1/shops/nearby?lat={village['lat']}&lng={village['lng']}",
                 f"/api/v1/products/{product['id']}/shops?village_id={village['id']}",
                 "/api/v1/shops/directory?lat=17.1&lng=79.6",
                 "/api/v1/shops/nearby",
                 "/api/v1/shops/directory"):
        r = await c.get(path)
        assert r.status_code == 200, (path, r.status_code, r.text)
