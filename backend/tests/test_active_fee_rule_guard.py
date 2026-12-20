import pytest

pytestmark = pytest.mark.asyncio


async def _active_rule(c, admin):
    rules = (await c.get("/api/v1/admin/fee-rules", headers=admin)).json()
    active = [r for r in rules if r["active"]]
    assert len(active) == 1, rules
    return active[0]


async def test_active_fee_rule_cannot_be_deleted_or_deactivated(ctx, admin):
    c = ctx["client"]
    # Admin sets a distinctive fee so a silent fallback would be visible.
    r = await c.put("/api/v1/admin/fee-rules", headers=admin, json={
        "base_paise": 15000, "per_km_paise": 3000, "round_to_paise": 500})
    assert r.status_code == 200, r.text
    active = await _active_rule(c, admin)

    # Deleting the active rule would revert fees to hardcoded defaults.
    r = await c.delete(f"/api/v1/admin/fee-rules/{active['id']}", headers=admin)
    assert r.status_code == 409, r.text
    # Deactivating it via PATCH has the same silent-fallback effect.
    r = await c.patch(f"/api/v1/admin/fee-rules/{active['id']}", headers=admin,
                      json={"active": False})
    assert r.status_code == 409, r.text
    still = await _active_rule(c, admin)
    assert still["id"] == active["id"] and still["base_paise"] == 15000

    # Normal patch of the active rule (admin app flow) still works.
    r = await c.patch(f"/api/v1/admin/fee-rules/{active['id']}", headers=admin,
                      json={"base_paise": 16000, "active": True})
    assert r.status_code == 200, r.text
    assert r.json()["base_paise"] == 16000 and r.json()["active"] is True


async def test_inactive_fee_rule_can_be_deleted(ctx, admin):
    c = ctx["client"]
    r = await c.post("/api/v1/admin/fee-rules", headers=admin, json={
        "base_paise": 9000, "per_km_paise": 1500, "round_to_paise": 500,
        "active": False})
    assert r.status_code == 201, r.text
    inactive_id = r.json()["id"]
    r = await c.delete(f"/api/v1/admin/fee-rules/{inactive_id}", headers=admin)
    assert r.status_code == 200, r.text
    rules = (await c.get("/api/v1/admin/fee-rules", headers=admin)).json()
    assert all(x["id"] != inactive_id for x in rules)
    assert sum(1 for x in rules if x["active"]) == 1
