"""SMS OTP adapter. Providers (priority order): Fast2SMS, 2Factor.in,
MSG91, Twilio Messages. Set SMS_PROVIDER=fast2sms|2factor|msg91|twilio to
force one. Mock only outside production; in production unconfigured/failing
SMS raises SmsError (per-request, never silently mocks)."""
import logging
import httpx
from .config import settings

log = logging.getLogger("rythulink")

class SmsError(RuntimeError):
    pass

async def _fast2sms(phone10: str, code: str) -> None:
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(
            "https://www.fast2sms.com/dev/bulkV2",
            headers={"Authorization": settings.fast2sms_api_key,
                     "Content-Type": "application/json"},
            json={"route": "dlt", "sender_id": settings.fast2sms_sender_id,
                  "message": settings.fast2sms_template_id,
                  "variables_values": code, "numbers": phone10})
    if r.status_code >= 400:
        raise SmsError(f"Fast2SMS OTP failed: HTTP {r.status_code}")

async def _twofactor(phone10: str, code: str) -> None:
    url = f"https://2factor.in/API/V1/{settings.twofactor_api_key}/SMS/{phone10}/{code}"
    if settings.twofactor_template:
        url += f"/{settings.twofactor_template}"
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(url)
    if r.status_code >= 400:
        raise SmsError(f"2Factor OTP failed: HTTP {r.status_code}")

async def _msg91(mobile: str, code: str) -> None:
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(
            "https://control.msg91.com/api/v5/otp",
            params={"template_id": settings.msg91_template_id, "mobile": mobile},
            headers={"authkey": settings.msg91_auth_key, "Content-Type": "application/json"},
            json={"otp": code})
    if r.status_code >= 400:
        raise SmsError(f"MSG91 OTP failed: HTTP {r.status_code}")

async def _twilio(mobile: str, code: str) -> None:
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Messages.json",
            auth=(settings.twilio_account_sid, settings.twilio_auth_token),
            data={"To": f"+{mobile}", "From": settings.twilio_from_number,
                  "Body": f"Your RythuLink OTP is {code}. Valid for 10 minutes."})
    if r.status_code >= 400:
        raise SmsError(f"Twilio OTP failed: HTTP {r.status_code}")

def _configured_providers():
    """[(name, coro_factory)] in priority order, only fully-configured ones."""
    providers = []
    if settings.fast2sms_api_key and settings.fast2sms_sender_id and settings.fast2sms_template_id:
        providers.append("fast2sms")
    if settings.twofactor_api_key:
        providers.append("2factor")
    if settings.msg91_auth_key and settings.msg91_template_id:
        providers.append("msg91")
    if settings.twilio_account_sid and settings.twilio_auth_token and settings.twilio_from_number:
        providers.append("twilio")
    forced = (settings.sms_provider or "").strip().lower()
    if forced:
        providers = [p for p in providers if p == forced]
    return providers

async def send_sms_otp(phone: str, code: str) -> str:
    """Returns provider name. Raises SmsError in production on failure."""
    phone10 = phone[-10:]
    mobile = f"91{phone10}"
    providers = _configured_providers()
    if not providers:
        if not settings.is_dev:
            raise SmsError("SMS OTP provider not configured (set FAST2SMS_*, "
                           "TWOFACTOR_*, MSG91_* or TWILIO_* env vars)")
        log.info("SMS MOCK OTP to %s", phone)
        return "mock"
    name = providers[0]
    try:
        if name == "fast2sms":
            await _fast2sms(phone10, code)
        elif name == "2factor":
            await _twofactor(phone10, code)
        elif name == "msg91":
            await _msg91(mobile, code)
        else:
            await _twilio(mobile, code)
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
    return name
