"""SMS OTP adapter. MSG91 (primary, India) or Twilio Messages.
Mock only outside production; in production unconfigured/failing SMS raises."""
import logging
import httpx
from .config import settings

log = logging.getLogger("rythulink")

class SmsError(RuntimeError):
    pass

async def send_sms_otp(phone: str, code: str) -> str:
    """Returns provider name. Raises SmsError in production on failure."""
    mobile = phone if phone.startswith("91") and len(phone) == 12 else f"91{phone[-10:]}"
    try:
        if settings.msg91_auth_key and settings.msg91_template_id:
            async with httpx.AsyncClient(timeout=10) as client:
                r = await client.post(
                    "https://control.msg91.com/api/v5/otp",
                    params={"template_id": settings.msg91_template_id, "mobile": mobile},
                    headers={"authkey": settings.msg91_auth_key, "Content-Type": "application/json"},
                    json={"otp": code})
            if r.status_code >= 400:
                raise SmsError(f"MSG91 OTP failed: HTTP {r.status_code}")
            return "msg91"
        if settings.twilio_account_sid and settings.twilio_auth_token and settings.twilio_from_number:
            async with httpx.AsyncClient(timeout=10) as client:
                r = await client.post(
                    f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Messages.json",
                    auth=(settings.twilio_account_sid, settings.twilio_auth_token),
                    data={"To": f"+{mobile}", "From": settings.twilio_from_number,
                          "Body": f"Your RythuLink OTP is {code}. Valid for 10 minutes."})
            if r.status_code >= 400:
                raise SmsError(f"Twilio OTP failed: HTTP {r.status_code}")
            return "twilio"
    except SmsError:
        if not settings.is_dev:
            raise
        log.warning("SMS send failed in dev; mock fallback")
        return "mock"
    except Exception as e:
        if not settings.is_dev:
            raise SmsError(f"SMS OTP dispatch failed: {e}") from e
        log.warning("SMS send failed in dev; mock fallback: %s", e)
        return "mock"
    if not settings.is_dev:
        raise SmsError("SMS OTP provider not configured (set MSG91_* or TWILIO_* env vars)")
    log.info("SMS MOCK OTP to %s", phone)
    return "mock"
