"""MRP of 0 paise must be rejected (#199).

Null is the sentinel for "MRP to be confirmed" — a stored 0 is a fake
₹0 MRP, and since stock prices must be > 0 and <= MRP, it also makes
the product impossible to stock or order.
"""
import pytest

pytestmark = pytest.mark.asyncio


async def test_create_product_with_zero_mrp_rejected(ctx, admin):
    c = ctx["client"]
    r = await c.post("/api/v1/admin/products", headers=admin, json={
        "name": "Zero MRP Fert", "weight_kg": 50, "mrp_paise": 0})
    assert r.status_code == 422, r.text


async def test_patch_product_to_zero_mrp_rejected_and_unchanged(ctx, admin):
    c = ctx["client"]
    before = (await c.get("/api/v1/products/p7")).json()
    r = await c.patch("/api/v1/admin/products/p7", headers=admin,
                      json={"mrp_paise": 0})
    assert r.status_code == 422, r.text
    after = (await c.get("/api/v1/products/p7")).json()
    assert after["mrp_paise"] == before["mrp_paise"]


async def test_null_and_positive_mrp_still_accepted(ctx, admin):
    c = ctx["client"]
    r = await c.post("/api/v1/admin/products", headers=admin, json={
        "name": "TBC MRP Fert", "weight_kg": 50, "mrp_paise": None})
    assert r.status_code == 201, r.text
    assert r.json()["mrp_paise"] is None
    pid = r.json()["id"]
    r = await c.patch(f"/api/v1/admin/products/{pid}", headers=admin,
                      json={"mrp_paise": 135000})
    assert r.status_code == 200, r.text
    assert r.json()["mrp_paise"] == 135000
    # Clearing back to TBC (explicit null) still works.
    r = await c.patch(f"/api/v1/admin/products/{pid}", headers=admin,
                      json={"mrp_paise": None})
    assert r.status_code == 200, r.text
    assert r.json()["mrp_paise"] is None
