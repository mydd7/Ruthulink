"""Admin account recovery (#19): issue a one-time password reset code for an
admin when no other admin can do it from the panel.

Run it on a trusted machine with the PRODUCTION database and secret (the code
is hashed with JWT_SECRET, so it must match the server's):

    cd backend
    DATABASE_URL='postgresql+asyncpg://...' JWT_SECRET='...' APP_ENV=production \\
    ADMIN_PHONES='98xxxxxxxx' python -m app.admin_recovery 98xxxxxxxx

It prints an 8-digit code valid for 30 minutes. Then, in the admin panel's
password reset (or POST /api/v1/auth/password/reset with role "admin"), enter
the phone, the code and a new password. Every other admin session for that
account is signed out. The issue is audit-logged as
"cli.admin_password_reset_issued" (no actor, no code in the log).

Only accounts with role "admin" whose phone is in ADMIN_PHONES qualify:
anyone with database access could already change any row, but this keeps the
tool from being used to take over farmer/shop/driver accounts by accident.
"""
import argparse
import asyncio
import sys

from sqlalchemy import select

from .config import settings
from .db import SessionLocal
from .models import User
from .security import norm_phone, valid_phone


async def issue_for_admin(session, phone):
    from .routes import issue_reset_code
    phone = norm_phone(phone)
    if not valid_phone(phone):
        raise SystemExit("Invalid Indian mobile number")
    if phone not in [x.strip() for x in settings.admin_phones.split(",") if x.strip()]:
        raise SystemExit("This number is not in ADMIN_PHONES")
    admin = (await session.execute(select(User).where(
        User.phone == phone, User.role == "admin"))).scalars().first()
    if not admin:
        raise SystemExit("No admin account with this number (register it in the admin panel first)")
    if not admin.is_active:
        raise SystemExit("This admin account is inactive")
    code, expires = await issue_reset_code(session, admin, None, "cli.admin_password_reset_issued")
    await session.commit()
    return code, expires


async def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("phone", help="the locked-out admin's mobile number")
    args = ap.parse_args(argv)
    async with SessionLocal() as session:
        code, expires = await issue_for_admin(session, args.phone)
    print(f"One-time reset code: {code}")
    print(f"Valid until {expires.isoformat()} (30 minutes, 5 tries, single use).")
    print("Enter it with the phone and a new password on the admin panel's reset screen.")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except SystemExit as e:
        if e.code not in (None, 0): print(e.code, file=sys.stderr)
        raise
