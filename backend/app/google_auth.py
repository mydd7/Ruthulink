"""Google ID-token verification via Google's tokeninfo endpoint.

No extra deps: httpx (already required) + audience check against
GOOGLE_CLIENT_IDS (comma-separated web/iOS/Android client IDs).
"""
import time

import httpx

from .config import settings

TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"


class GoogleAuthError(RuntimeError):
    pass


def configured_client_ids() -> list[str]:
    return [c.strip() for c in settings.google_client_ids.split(",") if c.strip()]


async def verify_google_id_token(id_token: str) -> dict:
    """Return verified claims or raise GoogleAuthError."""
    client_ids = configured_client_ids()
    if not client_ids:
        raise GoogleAuthError("Google sign-in is not configured (GOOGLE_CLIENT_IDS unset)")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            # POST, not GET: ID tokens in query strings land in proxy logs.
            r = await client.post(TOKENINFO_URL, data={"id_token": id_token})
    except Exception as e:  # network failure reaching Google
        raise GoogleAuthError(f"Could not verify Google token: {e}") from e
    if r.status_code != 200:
        raise GoogleAuthError("Invalid Google ID token")
    claims = r.json()
    if claims.get("aud") not in client_ids:
        raise GoogleAuthError("Google token audience mismatch")
    if claims.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise GoogleAuthError("Google token issuer mismatch")
    try:
        if int(claims.get("exp", 0)) < int(time.time()):
            raise GoogleAuthError("Google token expired")
    except (TypeError, ValueError):
        raise GoogleAuthError("Google token has no valid expiry")
    if not claims.get("sub"):
        raise GoogleAuthError("Google token missing subject")
    if claims.get("email") and str(claims.get("email_verified")).lower() not in ("true", "1"):
        raise GoogleAuthError("Google email is not verified")
    return claims
