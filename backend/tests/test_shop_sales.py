"""#351: shop sales summary comes from the server's records for a stated
window, like driver earnings (#44) — the app used to sum only the loaded
orders (limit 100) and call it 'Total sales'."""


async def _collected_pickup(c, farmer, shop):
    r = await c.post("/api/v1/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": "pickup",
        "items": [{"product_id": "p7", "qty": 1}]})
    assert r.status_code == 201, r.text
    o = r.json()
    assert (await c.post(f"/api/v1/orders/{o['id']}/accept", headers=shop)).status_code == 200
    assert (await c.post(f"/api/v1/orders/{o['id']}/pay", headers=farmer,
                         json={"method": "cash"})).status_code == 200
    assert (await c.post(f"/api/v1/orders/{o['id']}/confirm-payment", headers=shop)).status_code == 200
    assert (await c.post(f"/api/v1/orders/{o['id']}/ready", headers=shop, json={})).status_code == 200
    r = await c.post(f"/api/v1/orders/{o['id']}/collect", headers=shop,
                     json={"code": o["pickup_code"]})
    assert r.json()["state"] == "collected", r.text
    return o


async def test_shop_sales_from_server_records(ctx, farmer, shop):
    c = ctx["client"]
    r = await c.get("/api/v1/shops/me/sales", headers=shop)
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body["days"]) == 7 and body["days"][-1]["date"] == body["to"]
    assert body["totals"] == {"orders": 0, "sales_paise": 0}

    o = await _collected_pickup(c, farmer, shop)
    # A second order still in progress does not count as a sale yet.
    r = await c.post("/api/v1/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": "pickup",
        "items": [{"product_id": "p7", "qty": 1}]})
    assert r.status_code == 201, r.text

    t = (await c.get("/api/v1/shops/me/sales?days=1", headers=shop)).json()
    assert len(t["days"]) == 1
    assert t["totals"]["orders"] == 1
    assert t["totals"]["sales_paise"] == o["item_total_paise"]
    assert t["days"][0]["sales_paise"] == o["item_total_paise"]

    assert (await c.get("/api/v1/shops/me/sales?days=0", headers=shop)).status_code == 422
    assert (await c.get("/api/v1/shops/me/sales", headers=farmer)).status_code == 403
