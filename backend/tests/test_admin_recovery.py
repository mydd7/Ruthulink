"""Admin recovery CLI (#19) issues a code the normal reset endpoint accepts."""
import pytest
from sqlalchemy import select

from app import admin_recovery, routes
from app.config import settings
from app.models import AuditLog

pytestmark = pytest.mark.asyncio
ADMIN = "9000000099"  # demo admin phone in dev ADMIN_PHONES


@pytest.fixture(autouse=True)
def _clear_limits():
    routes._buckets.clear(); routes._login_failures.clear()
    yield
    routes._buckets.clear(); routes._login_failures.clear()


async def test_cli_code_resets_admin_password(ctx, admin):
    c = ctx["client"]
    async with ctx["maker"]() as s:
        code, _ = await admin_recovery.issue_for_admin(s, ADMIN)
    r = await c.post("/api/v1/auth/password/reset",
                     json={"phone": ADMIN, "role": "admin", "code": code, "new_password": "adminpw9"})
    assert r.status_code == 200, r.text
    assert (await c.get("/api/v1/me", headers=admin)).status_code == 401  # old session signed out
    r = await c.post("/api/v1/auth/login", json={"phone": ADMIN, "password": "adminpw9", "role": "admin"})
    assert r.status_code == 200
    async with ctx["maker"]() as s:
        log = (await s.execute(select(AuditLog).where(
            AuditLog.action == "cli.admin_password_reset_issued"))).scalars().one()
        assert log.actor_id is None and code not in (log.detail or "")


async def test_cli_refuses_non_admins(ctx, admin, farmer, monkeypatch):
    async with ctx["maker"]() as s:
        with pytest.raises(SystemExit, match="not in ADMIN_PHONES"):
            await admin_recovery.issue_for_admin(s, "9000000020")  # the farmer fixture
        with pytest.raises(SystemExit, match="Invalid"):
            await admin_recovery.issue_for_admin(s, "123")
        monkeypatch.setattr(settings, "admin_phones", f"{ADMIN},9123456780")
        with pytest.raises(SystemExit, match="No admin account"):
            await admin_recovery.issue_for_admin(s, "9123456780")
