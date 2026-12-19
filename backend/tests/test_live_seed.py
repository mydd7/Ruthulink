import pytest
from sqlalchemy import select, func
from app.config import Settings
from app.models import Shop, Village, Product, User, Driver
from app.seed import seed_real

@pytest.mark.asyncio
async def test_real_seed_counts(ctx):
    # ctx already has demo seed; use fresh counts via seed_real idempotence on same DB
    async with ctx["maker"]() as s:
        result = await seed_real(s)
        shops = (await s.execute(select(func.count()).select_from(Shop).where(Shop.id.like("rl-%")))).scalar()
        pending = (await s.execute(select(func.count()).select_from(Shop).where(
            Shop.id.like("rl-%"), Shop.status == "pending", Shop.claimed == False))).scalar()  # noqa
        villages = (await s.execute(select(func.count()).select_from(Village).where(Village.id.like("v-%")))).scalar()
        urea = await s.get(Product, "urea-45")
    assert result["shops_total"] == 272 and shops == 272 and pending == 272
    assert result["mandals"] == 23 and villages >= 302
    assert urea.availability_only and urea.mrp_paise == 26650
    assert result["products"] == 92  # 57 generic grades + 35 branded shelf products

def test_production_config_fails_loud(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    s = Settings(app_env="production", database_url="sqlite+aiosqlite:///./x.db",
                 jwt_secret="dev-secret-change-me", admin_phones="9000000099",
                 cors_origins="*", seed_demo=True)
    with pytest.raises(RuntimeError) as e:
        s.validate()
    msg = str(e.value)
    for needle in ("JWT_SECRET", "DATABASE_URL", "ADMIN_PHONES", "SEED_DEMO", "CORS"):
        assert needle in msg

def test_production_config_ok():
    s = Settings(app_env="production",
                 database_url="postgresql+asyncpg://u:p@host/db",
                 jwt_secret="x" * 40, admin_phones="9876543210",
                 cors_origins="https://satishkodidela.github.io",
                 msg91_auth_key="k", msg91_template_id="t")
    s.validate()  # no raise


def test_production_config_ok_without_sms_yet():
    # Guest-first launch: backend must start before MSG91/DLT approval;
    # OTP login errors per-request until SMS is configured.
    s = Settings(app_env="production",
                 database_url="postgresql+asyncpg://u:p@host/db",
                 jwt_secret="x" * 40, admin_phones="9876543210",
                 cors_origins="https://satishkodidela.github.io")
    assert not s.sms_configured
    s.validate()  # no raise
