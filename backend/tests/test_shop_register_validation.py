"""Registering a new shop must meet the same licence/UPI bar as claiming a
directory listing (#189): PATCH cannot fix authorisation fields and
re-registering 409s, so a missing/expired licence accepted at register
strands the owner in a permanently unapprovable pending shop. Admin approve
must also refuse legacy rows with no licence number or UPI."""
from datetime import date, timedelta

from sqlalchemy import select

from app.models import Shop
from tests.conftest import login

FUTURE = (date.today() + timedelta(days=365)).isoformat()
PAST = (date.today() - timedelta(days=1)).isoformat()
VALID = {"name": "Valid Shop", "authorisation_no": "TS-SRY-2026-777",
         "authorisation_expiry": FUTURE, "upi_id": "validshop@okbank"}


async def test_register_rejects_missing_or_expired_licence_and_bad_upi(ctx):
    c = ctx["client"]
    h = await login(c, "9000000171", "shop")
    for payload in (
        {**VALID, "authorisation_no": ""},
        {**VALID, "authorisation_no": "  "},
        {k: v for k, v in VALID.items() if k != "authorisation_expiry"},
        {**VALID, "authorisation_expiry": PAST},
        {**VALID, "upi_id": ""},
        {**VALID, "upi_id": "not-a-upi-id"},
    ):
        r = await c.post("/api/v1/shops/register", headers=h, json=payload)
        assert r.status_code == 422, (payload, r.text)
    # Nothing was created, so a corrected retry is not blocked by a 409.
    r = await c.post("/api/v1/shops/register", headers=h, json={
        **VALID, "authorisation_no": "  TS-SRY-2026-777  ",
        "upi_id": "  validshop@okbank  "})
    assert r.status_code == 201, r.text
    assert r.json()["authorisation_no"] == "TS-SRY-2026-777"
    assert r.json()["upi_id"] == "validshop@okbank"
    assert r.json()["status"] == "pending"


async def test_admin_approve_rejects_legacy_shop_without_licence_or_upi(ctx, admin):
    c = ctx["client"]
    h = await login(c, "9000000172", "shop")
    r = await c.post("/api/v1/shops/register", headers=h, json=VALID)
    assert r.status_code == 201, r.text
    shop_id = r.json()["id"]
    # Simulate a row created before register validation existed.
    async with ctx["maker"]() as s:
        shop = (await s.execute(select(Shop).where(Shop.id == shop_id))).scalar_one()
        shop.authorisation_no = ""
        await s.commit()
    r = await c.post(f"/api/v1/admin/shops/{shop_id}/approve", headers=admin)
    assert r.status_code == 409, r.text
    async with ctx["maker"]() as s:
        shop = (await s.execute(select(Shop).where(Shop.id == shop_id))).scalar_one()
        shop.authorisation_no = "TS-SRY-2026-777"; shop.upi_id = ""
        await s.commit()
    r = await c.post(f"/api/v1/admin/shops/{shop_id}/approve", headers=admin)
    assert r.status_code == 409, r.text
    async with ctx["maker"]() as s:
        shop = (await s.execute(select(Shop).where(Shop.id == shop_id))).scalar_one()
        shop.upi_id = "validshop@okbank"
        await s.commit()
    r = await c.post(f"/api/v1/admin/shops/{shop_id}/approve", headers=admin)
    assert r.status_code == 200 and r.json()["status"] == "approved", r.text
