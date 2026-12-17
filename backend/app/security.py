import base64, hashlib, hmac, os, re
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from .config import settings
from .db import get_session
from .models import User

def hash_code(phone, code):
    return hashlib.sha256(f"{phone}:{code}:{settings.jwt_secret}".encode()).hexdigest()

def make_token(user):
    payload = {"sub": user.id, "role": user.role, "phone": user.phone,
               "exp": datetime.now(timezone.utc) + timedelta(days=settings.jwt_expire_days)}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")

def valid_phone(p): return bool(re.fullmatch(r"[6-9]\d{9}", (p or "").replace(" ", "").replace("+91", "")))
def norm_phone(p): return (p or "").replace(" ", "").replace("+91", "")

async def current_user(request: Request, session: AsyncSession = Depends(get_session)):
    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        raise HTTPException(401, "Missing bearer token")
    try:
        payload = jwt.decode(auth[7:], settings.jwt_secret, algorithms=["HS256"])
    except Exception:
        raise HTTPException(401, "Invalid or expired token")
    user = await session.get(User, payload.get("sub"))
    if not user or not user.is_active:
        raise HTTPException(401, "User not found or deleted")
    return user

def require(*roles):
    async def dep(user: User = Depends(current_user)):
        if roles and user.role not in roles:
            raise HTTPException(403, f"Role {user.role} cannot access this endpoint")
        return user
    return dep

def sign_file(upload_id):
    return hmac.new(settings.jwt_secret.encode(), upload_id.encode(), hashlib.sha256).hexdigest()[:32]

def verify_file_token(upload_id, token):
    return hmac.compare_digest(sign_file(upload_id), token or "")

async def optional_user(request: Request, session: AsyncSession = Depends(get_session)):
    """Guest browsing: user if a valid bearer token is present, else None.
    Never raises — a stale/invalid token must not block public reads."""
    try:
        return await current_user(request, session)
    except HTTPException:
        return None


# ---- Password hashing: PBKDF2-HMAC-SHA256 (stdlib, no extra deps) ----
_PBKDF2_ITERATIONS = 600_000

def hash_password(password: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, _PBKDF2_ITERATIONS)
    return "pbkdf2_sha256${}${}${}".format(
        _PBKDF2_ITERATIONS,
        base64.b64encode(salt).decode(),
        base64.b64encode(dk).decode())

def verify_password(password: str, stored: str | None) -> bool:
    if not stored:
        return False
    try:
        algo, iterations, salt_b64, dk_b64 = stored.split("$")
        if algo != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode(),
                                 base64.b64decode(salt_b64), int(iterations))
        return hmac.compare_digest(dk, base64.b64decode(dk_b64))
    except Exception:
        return False
