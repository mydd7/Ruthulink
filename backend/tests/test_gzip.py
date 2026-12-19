"""API responses are gzip-compressed for slow networks (#14)."""
import pytest

pytestmark = pytest.mark.asyncio


async def test_large_json_is_gzipped(ctx):
    c = ctx["client"]
    r = await c.get("/api/v1/shops/directory?limit=500", headers={"Accept-Encoding": "gzip"})
    assert r.status_code == 200
    assert r.headers.get("content-encoding") == "gzip"
    assert isinstance(r.json(), list) and r.json()  # httpx decodes transparently


async def test_small_and_uncompressed_requests_untouched(ctx):
    c = ctx["client"]
    r = await c.get("/health", headers={"Accept-Encoding": "gzip"})
    assert "content-encoding" not in r.headers  # under minimum_size
    r = await c.get("/api/v1/shops/directory?limit=500", headers={"Accept-Encoding": "identity"})
    assert "content-encoding" not in r.headers
