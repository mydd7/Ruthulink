"""Interim admin-assisted password reset (#3)."""
from datetime import timedelta

import pytest
from sqlalchemy import select

from app import routes
from app.models import PasswordReset, AuditLog, now

pytestmark = pytest.mark.asyncio

REG = {"name": "Test Farmer", "phone": "9876543210", "password": "secret6", "role": "farmer"}


@pytest.fixture(autouse=True)
def _clear_limits():
    routes._buckets.clear(); routes._login_failures.clear()
    yield
    routes._buckets.clear(); routes._login_failures.clear()


async def _register(c):
    r = await c.post("/api/v1/auth/register", json=REG)
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


async def _issue(c, admin, phone=REG["phone"], role="farmer"):
    return await c.post("/api/v1/admin/users/password-reset", headers=admin,
                        json={"phone": phone, "role": role})


async def _reset(c, code, password="newpass7", phone=REG["phone"], role="farmer"):
    return await c.post("/api/v1/auth/password/reset",
                        json={"phone": phone, "role": role, "code": code, "new_password": password})


async def test_full_reset_flow_signs_out_old_sessions(ctx, admin):
    c = ctx["client"]
    old = await _register(c)
    r = await _issue(c, admin)
    assert r.status_code == 201, r.text
    body = r.json()
    code = body["code"]
    assert len(code) == 8 and code.isdigit()
    assert body["user"]["phone"] == REG["phone"] and body["expires_at"]

    r = await _reset(c, code)
    assert r.status_code == 200, r.text
    new = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert (await c.get("/api/v1/me", headers=new)).status_code == 200
    # Old token (issued before the reset) no longer works.
    assert (await c.get("/api/v1/me", headers=old)).status_code == 401
    # New password logs in, old one doesn't.
    login = lambda pw: c.post("/api/v1/auth/login", json={"phone": REG["phone"], "password": pw, "role": "farmer"})
    assert (await login("newpass7")).status_code == 200
    assert (await login("secret6")).status_code == 401
    # Code is single use.
    assert (await _reset(c, code, "another8")).status_code == 400

    async with ctx["maker"]() as s:
        rows = (await s.execute(select(AuditLog).where(AuditLog.action.like("%password_reset%")))).scalars().all()
        actions = {a.action for a in rows}
        assert {"admin.password_reset_issued", "auth.password_reset"} <= actions
        assert all(code not in (a.detail or "") for a in rows)
        stored = (await s.execute(select(PasswordReset))).scalars().all()
        assert stored and all(code not in p.code_hash for p in stored)


async def test_only_admin_can_issue(ctx, farmer, shop):
    c = ctx["client"]
    await _register(c)
    assert (await _issue(c, farmer)).status_code == 403
    assert (await _issue(c, shop)).status_code == 403
    r = await c.post("/api/v1/admin/users/password-reset", json={"phone": REG["phone"], "role": "farmer"})
    assert r.status_code == 401


async def test_admin_lookup_errors(ctx, admin):
    c = ctx["client"]
    assert (await _issue(c, admin, phone="9123456780")).status_code == 404
    assert (await _issue(c, admin, role="bogus")).status_code == 422


async def test_no_account_enumeration(ctx, admin):
    c = ctx["client"]
    await _register(c)
    unknown = await _reset(c, "12345678", phone="9123456780")
    no_code = await _reset(c, "12345678")
    assert unknown.status_code == no_code.status_code == 400
    assert unknown.json() == no_code.json() == {"detail": routes.RESET_GENERIC_ERROR}


async def test_wrong_codes_burn_the_code(ctx, admin):
    c = ctx["client"]
    await _register(c)
    code = (await _issue(c, admin)).json()["code"]
    wrong = "00000000" if code != "00000000" else "11111111"
    for _ in range(routes.RESET_MAX_ATTEMPTS):
        r = await _reset(c, wrong)
        assert r.status_code == 400 and r.json()["detail"] == routes.RESET_GENERIC_ERROR
    # Even the right code is refused once the attempts are used up.
    assert (await _reset(c, code)).status_code == 400


async def test_expired_and_superseded_codes(ctx, admin):
    c = ctx["client"]
    await _register(c)
    first = (await _issue(c, admin)).json()["code"]
    second = (await _issue(c, admin)).json()["code"]
    if first != second:
        assert (await _reset(c, first)).status_code == 400  # voided by the newer code
    async with ctx["maker"]() as s:
        p = (await s.execute(select(PasswordReset).where(PasswordReset.used_at.is_(None)))).scalars().one()
        p.expires_at = now() - timedelta(seconds=1)
        await s.commit()
    assert (await _reset(c, second)).status_code == 400


async def test_short_password_rejected_before_code_is_spent(ctx, admin):
    c = ctx["client"]
    await _register(c)
    code = (await _issue(c, admin)).json()["code"]
    assert (await _reset(c, code, password="123")).status_code == 422
    assert (await _reset(c, code)).status_code == 200


async def test_inactive_account(ctx, admin):
    c = ctx["client"]
    token = await _register(c)
    code = (await _issue(c, admin)).json()["code"]
    assert (await c.delete("/api/v1/me", headers=token)).status_code in (200, 204)
    assert (await _reset(c, code)).status_code == 400
    assert (await _issue(c, admin)).status_code in (404, 409)
