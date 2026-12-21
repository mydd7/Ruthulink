"""Public shop stock (#416): a claimed+approved shop's stock must be
visible on its farmer shop page; unapproved/expired shops expose none,
and availability-only urea never looks orderable."""


async def test_approved_shop_stock_is_public(ctx):
    c = ctx["client"]
    r = await c.get("/api/v1/shops/s1/stock")  # guest, no auth
    assert r.status_code == 200, r.text
    rows = r.json()
    assert rows, "approved stocked shop must expose rows"
    ids = [row["product"]["id"] for row in rows]
    assert "p7" in ids
    assert "p1" not in ids  # urea: availability-only, never orderable here
    row = next(row for row in rows if row["product"]["id"] == "p7")
    assert row["stock"]["shop_id"] == "s1"
    assert row["stock"]["price_paise"] > 0
    assert row["product"]["name_te"]
    # No owner/PII leak in the public payload.
    assert "owner" not in str(rows).lower()
    assert "upi" not in str(rows).lower()


async def test_expired_or_unknown_shop_stock(ctx):
    c = ctx["client"]
    # s6: approved status but licence expired -> no public stock.
    r = await c.get("/api/v1/shops/s6/stock")
    assert r.status_code == 200 and r.json() == []
    r = await c.get("/api/v1/shops/no-such-shop/stock")
    assert r.status_code == 404
