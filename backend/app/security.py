import hashlib, hmac, re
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
