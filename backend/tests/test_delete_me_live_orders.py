import pytest

pytestmark = pytest.mark.asyncio


async def make_order(client, farmer, fulfilment="pickup"):
    r = await client.post("/api/v1/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": fulfilment, "village_id": "v1",
        "items": [{"product_id": "p7", "qty": 1}]})
    assert r.status_code == 201, r.text
    return r.json()


async def test_delete_me_blocked_while_farmer_or_shop_has_live_order(ctx, farmer, shop):
    """#247: deleting mid-order wipes identity / suspends the shop and
    strands the other party. Block until the order is terminal."""
    c = ctx["client"]
    o = await make_order(c, farmer)
    for headers in (farmer, shop):
        r = await c.delete("/api/v1/me", headers=headers)
        assert r.status_code == 409, r.text
        # Account untouched: still logged in.
        assert (await c.get("/api/v1/me", headers=headers)).status_code == 200
    # Once terminal (cancelled), deletion works as before.
    r = await c.post(f"/api/v1/orders/{o['id']}/cancel", headers=farmer)
    assert r.json()["state"] == "cancelled"
    assert (await c.delete("/api/v1/me", headers=farmer)).json()["deleted"] is True
    assert (await c.get("/api/v1/me", headers=farmer)).status_code == 401


async def test_delete_me_blocked_while_driver_on_live_trip(ctx, farmer, shop, driver):
    c = ctx["client"]
    o = await make_order(c, farmer, "delivery")
    assert (await c.post(f"/api/v1/orders/{o['id']}/accept", headers=shop)).status_code == 200
    r = await c.post(f"/api/v1/orders/{o['id']}/driver-accept", headers=driver)
    assert r.status_code == 200, r.text
    r = await c.delete("/api/v1/me", headers=driver)
    assert r.status_code == 409, r.text
    assert (await c.get("/api/v1/me", headers=driver)).status_code == 200
    # Driver profile not suspended by the refused deletion.
    me = (await c.get("/api/v1/drivers/me", headers=driver)).json()
    assert me["status"] != "suspended"
