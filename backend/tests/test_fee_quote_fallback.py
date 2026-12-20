"""#151: fee quote village resolution must mirror create_order.

create_order falls back to the farmer's profile village_id when the
request has none; the quote used to fall back to the shop's own
coordinates (distance 0), so checkout could show a lower fee than the
fee charged on the order.
"""


async def test_quote_falls_back_to_profile_village(ctx, farmer):
    c = ctx["client"]
    # Demo farmer f1's profile village is v1; shop s1 sits ~1.6km from it.
    explicit = await c.post("/api/v1/delivery-fee/quote", headers=farmer,
                            json={"shop_id": "s1", "village_id": "v1", "weight_kg": 25})
    assert explicit.status_code == 200, explicit.text
    implicit = await c.post("/api/v1/delivery-fee/quote", headers=farmer,
                            json={"shop_id": "s1", "weight_kg": 25})
    assert implicit.status_code == 200, implicit.text
    assert implicit.json()["distance_km"] > 0
    assert implicit.json()["fee_paise"] == explicit.json()["fee_paise"]
    assert implicit.json()["distance_km"] == explicit.json()["distance_km"]


async def test_quote_unknown_village_rejected_like_create_order(ctx, farmer):
    c = ctx["client"]
    r = await c.post("/api/v1/delivery-fee/quote", headers=farmer,
                     json={"shop_id": "s1", "village_id": "no-such-village"})
    assert r.status_code == 422, r.text


async def test_quote_guest_without_village_keeps_base_fee(ctx):
    c = ctx["client"]
    r = await c.post("/api/v1/delivery-fee/quote", json={"shop_id": "s1"})
    assert r.status_code == 200, r.text
    assert r.json()["distance_km"] == 0
