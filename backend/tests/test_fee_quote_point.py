"""#207: fee quote must not mix a half GPS point with the village/shop axis,
and the (0, 0) no-GPS sentinel must not quote a ~7,000 km fee."""


async def test_quote_half_point_rejected(ctx, farmer):
    c = ctx["client"]
    for payload in ({"shop_id": "s1", "village_id": "v1", "lat": 17.0},
                    {"shop_id": "s1", "village_id": "v1", "lng": 79.0}):
        r = await c.post("/api/v1/delivery-fee/quote", headers=farmer, json=payload)
        assert r.status_code == 422, r.text


async def test_quote_zero_zero_rejected(ctx, farmer):
    c = ctx["client"]
    r = await c.post("/api/v1/delivery-fee/quote", headers=farmer,
                     json={"shop_id": "s1", "village_id": "v1", "lat": 0, "lng": 0})
    assert r.status_code == 422, r.text


async def test_quote_complete_pair_and_fallback_still_work(ctx, farmer):
    c = ctx["client"]
    # Complete pair: quoted from that point (distance > 0 from shop s1).
    r = await c.post("/api/v1/delivery-fee/quote", headers=farmer,
                     json={"shop_id": "s1", "lat": 17.0, "lng": 79.0, "weight_kg": 25})
    assert r.status_code == 200, r.text
    assert r.json()["distance_km"] > 0
    # Single-axis zero is a real coordinate, not the sentinel.
    r = await c.post("/api/v1/delivery-fee/quote", headers=farmer,
                     json={"shop_id": "s1", "lat": 0, "lng": 79.0})
    assert r.status_code == 200, r.text
    # No pair: village fallback unchanged.
    r = await c.post("/api/v1/delivery-fee/quote", headers=farmer,
                     json={"shop_id": "s1", "village_id": "v1", "weight_kg": 25})
    assert r.status_code == 200, r.text
    assert r.json()["fee_paise"] >= 10000
