"""Urea is availability-only: a shop must not be able to stock it (#430)."""

async def test_stock_put_rejects_availability_only_urea(ctx, shop):
    c = ctx["client"]
    # p1 is Urea 45kg, availability_only=True in the seed.
    r = await c.put("/api/v1/shops/me/stock/p1", headers=shop,
                    json={"qty": 50, "price_paise": 26650, "out_of_stock": False})
    assert r.status_code == 422 and "availability-only" in r.text
    rows = (await c.get("/api/v1/shops/me/stock", headers=shop)).json()
    assert all(row["productId"] != "p1" or row["qty"] != 50 for row in rows)

async def test_stock_put_still_accepts_normal_product(ctx, shop):
    c = ctx["client"]
    r = await c.put("/api/v1/shops/me/stock/p7", headers=shop,
                    json={"qty": 5, "price_paise": 90000, "out_of_stock": False})
    assert r.status_code == 200
