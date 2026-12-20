"""Product weight_kg must be a real per-unit weight (#203).

weight_kg=0 made every order containing the product weigh 0 kg, so driver
capacity checks (including the 40kg two-wheeler cap) passed for any load.
The admin UI already requires weight > 0; the API must too.
"""
import pytest

pytestmark = pytest.mark.asyncio


async def test_create_product_zero_or_missing_weight_rejected(ctx, admin):
    c = ctx["client"]
    for payload in ({"name": "Zero Weight Fert", "weight_kg": 0},
                    {"name": "No Weight Fert"}):
        r = await c.post("/api/v1/admin/products", headers=admin, json=payload)
        assert r.status_code == 422, r.text


async def test_create_and_patch_product_real_weight(ctx, admin):
    c = ctx["client"]
    r = await c.post("/api/v1/admin/products", headers=admin, json={
        "name": "Weighted Fert", "weight_kg": 45, "mrp_paise": None})
    assert r.status_code == 201, r.text
    pid = r.json()["id"]
    assert r.json()["weight_kg"] == 45

    # Zeroing the weight via PATCH is rejected and changes nothing.
    r = await c.patch(f"/api/v1/admin/products/{pid}", headers=admin,
                      json={"weight_kg": 0})
    assert r.status_code == 422, r.text

    # Patching another field without weight_kg still works (admin MRP save),
    # and patching a real weight works.
    r = await c.patch(f"/api/v1/admin/products/{pid}", headers=admin,
                      json={"mrp_paise": 123400})
    assert r.status_code == 200, r.text
    assert r.json()["weight_kg"] == 45
    r = await c.patch(f"/api/v1/admin/products/{pid}", headers=admin,
                      json={"weight_kg": 25})
    assert r.status_code == 200, r.text
    assert r.json()["weight_kg"] == 25
