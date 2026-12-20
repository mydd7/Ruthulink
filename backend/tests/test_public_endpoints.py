"""Guest-first browsing: catalogue reads public, everything else authed."""
import pytest

PRIVATE_SHOP_FIELDS = {"document_url", "upi_id", "upiId",
                       "subscription_status", "subscription_plan"}


@pytest.mark.asyncio
async def test_public_catalogue_without_token(ctx):
    c = ctx["client"]
    for path in ("/api/v1/shops/directory", "/api/v1/products",
                 "/api/v1/villages", "/api/v1/mandals", "/api/v1/shops/nearby"):
        r = await c.get(path)
        assert r.status_code == 200, (path, r.text)
        assert isinstance(r.json(), list) and r.json(), path


@pytest.mark.asyncio
async def test_public_product_and_shop_detail(ctx):
    c = ctx["client"]
    product = (await c.get("/api/v1/products")).json()[0]
    r = await c.get(f"/api/v1/products/{product['id']}")
    assert r.status_code == 200 and r.json()["id"] == product["id"]
    r = await c.get(f"/api/v1/products/{product['id']}/shops")
    assert r.status_code == 200

    shop = (await c.get("/api/v1/shops/directory")).json()[0]
    assert not (PRIVATE_SHOP_FIELDS & shop.keys()), shop.keys()
    assert "phone" in shop  # farmer call button
    r = await c.get(f"/api/v1/shops/{shop['id']}")
    assert r.status_code == 200, r.text
    assert not (PRIVATE_SHOP_FIELDS & r.json().keys())


@pytest.mark.asyncio
async def test_guest_with_stale_token_still_browses(ctx):
    r = await ctx["client"].get("/api/v1/shops/directory",
                                 headers={"Authorization": "Bearer stale.invalid.token"})
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_protected_endpoints_still_401(ctx):
    c = ctx["client"]
    for method, path in (("GET", "/api/v1/me"), ("GET", "/api/v1/orders"),
                         ("POST", "/api/v1/orders"), ("GET", "/api/v1/shops/me"),
                         ("GET", "/api/v1/shops/me/stock"),
                         ("PUT", "/api/v1/shops/me/stock/x"),
                         ("GET", "/api/v1/drivers/me"),
                         ("GET", "/api/v1/admin/shops"),
                         ("GET", "/api/v1/admin/products")):
        r = await c.request(method, path, json={} if method in ("POST", "PUT") else None)
        assert r.status_code == 401, (method, path, r.status_code, r.text)


@pytest.mark.asyncio
async def test_suspended_shop_detail_hidden_from_public(ctx, admin, farmer, shop):
    """Directory hides suspended shops; direct-ID detail must too (#225).
    Owner/admin keep the full view; other listings stay guest-browsable."""
    c = ctx["client"]
    assert (await c.get("/api/v1/shops/s1")).status_code == 200
    r = await c.post("/api/v1/admin/shops/s1/suspend", headers=admin)
    assert r.status_code == 200, r.text
    assert (await c.get("/api/v1/shops/s1")).status_code == 404  # guest
    assert (await c.get("/api/v1/shops/s1", headers=farmer)).status_code == 404
    owner = await c.get("/api/v1/shops/s1", headers=shop)
    assert owner.status_code == 200 and owner.json()["status"] == "suspended"
    assert (await c.get("/api/v1/shops/s1", headers=admin)).status_code == 200
    # Non-suspended directory listings remain publicly browsable.
    assert (await c.get("/api/v1/shops/s2")).status_code == 200


@pytest.mark.asyncio
async def test_huge_pagination_offset_is_422_not_500(ctx):
    # Offset beyond Postgres bigint would overflow in OFFSET -> 500 (#181);
    # every paginated endpoint must reject it as 422 instead.
    c = ctx["client"]
    for path in ("/api/v1/villages", "/api/v1/products",
                 "/api/v1/shops/directory"):
        r = await c.get(f"{path}?offset=99999999999999999999")
        assert r.status_code == 422, (path, r.status_code, r.text)
        r = await c.get(f"{path}?offset=1")
        assert r.status_code == 200, (path, r.status_code, r.text)


@pytest.mark.asyncio
async def test_listing_zero_point_rejected(ctx):
    """#219: (0,0) no-fix sentinel must 422 on listing origins (half-point
    and unknown-village cases are covered by listing_origin's other tests)."""
    c = ctx["client"]
    product = (await c.get("/api/v1/products")).json()[0]
    bases = ("/api/v1/shops/nearby", "/api/v1/shops/directory",
             f"/api/v1/products/{product['id']}/shops")
    for base in bases:
        r = await c.get(base + "?lat=0&lng=0")
        assert r.status_code == 422, (base, r.status_code, r.text)
        assert (await c.get(base + "?lat=17.1&lng=79.6")).status_code == 200
        assert (await c.get(base)).status_code == 200
