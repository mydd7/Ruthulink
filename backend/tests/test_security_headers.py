"""Security/cache headers on every API response (#132).

Order codes, phone numbers and live price/stock must never be stored by a
browser/intermediary cache, sniffed as another type, or framed.
"""

async def test_public_api_response_headers(ctx):
    r = await ctx["client"].get("/api/v1/products")
    assert r.status_code == 200
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["referrer-policy"] == "no-referrer"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["cache-control"] == "no-store"

async def test_authenticated_response_no_store(ctx, farmer):
    r = await ctx["client"].get("/api/v1/me", headers=farmer)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    assert r.headers["x-content-type-options"] == "nosniff"

async def test_error_response_headers(ctx):
    r = await ctx["client"].get("/api/v1/me")  # unauthenticated
    assert r.status_code == 401
    assert r.headers["cache-control"] == "no-store"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"

async def test_health_has_security_headers_but_no_no_store(ctx):
    r = await ctx["client"].get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}
    assert r.headers["x-content-type-options"] == "nosniff"
    assert "cache-control" not in r.headers

async def test_rate_limited_response_headers(ctx):
    # #149: the 429 comes from middleware; it must still carry headers.
    import time
    from collections import deque
    from app import main as app_main
    for ip in ("127.0.0.1", "testclient", "unknown"):
        app_main._hits[ip] = deque([time.time()] * 10_000)
    r = await ctx["client"].get("/api/v1/products")
    assert r.status_code == 429
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["referrer-policy"] == "no-referrer"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["cache-control"] == "no-store"

async def test_unhandled_error_response_headers(ctx):
    # #149: the 500 handler runs outside user middleware; headers itself.
    import httpx
    from app.main import app
    if not any(getattr(r, "path", None) == "/api/v1/_boom149" for r in app.routes):
        async def boom():
            raise RuntimeError("boom")
        app.add_api_route("/api/v1/_boom149", boom, methods=["GET"])
    transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        r = await client.get("/api/v1/_boom149")
    assert r.status_code == 500
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["referrer-policy"] == "no-referrer"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["cache-control"] == "no-store"
