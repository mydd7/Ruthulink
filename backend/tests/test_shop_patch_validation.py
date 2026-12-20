"""PATCH /shops/me must not blank/invalidate required shop profile fields
(#195): claim/register validate UPI, name and phone, so patch must too —
an approved shop with a blanked UPI has no payment destination."""


async def test_patch_rejects_invalid_upi_and_keeps_stored(ctx, shop):
    c = ctx["client"]
    before = (await c.get("/api/v1/shops/me", headers=shop)).json()
    for bad in ("", "   ", "not-a-upi", "@okbank", "shop@", "shop @okbank"):
        r = await c.patch("/api/v1/shops/me", headers=shop, json={"upi_id": bad})
        assert r.status_code == 422, (bad, r.text)
    after = (await c.get("/api/v1/shops/me", headers=shop)).json()
    assert after["upi_id"] == before["upi_id"]


async def test_patch_valid_upi_stored_stripped(ctx, shop):
    c = ctx["client"]
    r = await c.patch("/api/v1/shops/me", headers=shop,
                      json={"upi_id": "  newshop@okbank  "})
    assert r.status_code == 200, r.text
    assert r.json()["upi_id"] == "newshop@okbank"


async def test_patch_rejects_blank_name_hours_and_phone(ctx, shop):
    c = ctx["client"]
    before = (await c.get("/api/v1/shops/me", headers=shop)).json()
    for payload in ({"name": ""}, {"name": "   "},
                    {"opening_hours": ""}, {"opening_hours": "  "},
                    {"phone": ""}, {"phone": "123"}):
        r = await c.patch("/api/v1/shops/me", headers=shop, json=payload)
        assert r.status_code == 422, (payload, r.text)
    after = (await c.get("/api/v1/shops/me", headers=shop)).json()
    assert after["name"] == before["name"]
    assert after["phone"] == before["phone"]


async def test_patch_partial_and_valid_values_still_work(ctx, shop):
    c = ctx["client"]
    r = await c.patch("/api/v1/shops/me", headers=shop, json={"is_open": False})
    assert r.status_code == 200, r.text
    r = await c.patch("/api/v1/shops/me", headers=shop,
                      json={"name": "  Renamed Fertilisers  ",
                            "opening_hours": " 7:00 AM – 9:00 PM "})
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "Renamed Fertilisers"
    assert r.json()["opening_hours"] == "7:00 AM – 9:00 PM"
