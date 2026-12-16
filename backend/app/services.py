import logging, math, os
from datetime import datetime, timedelta, timezone, date
import httpx
from sqlalchemy import select, update
from .models import AuditLog, Notification, ShopStock, User

log = logging.getLogger("rythulink")

def aware(dt):
    if dt is None: return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)

def haversine_km(lat1, lng1, lat2, lng2):
    # Fallback distance; with PostgreSQL+PostGIS in production ST_Distance can
    # replace this, but haversine keeps SQLite/demo behaviour identical.
    if not all([lat1, lng1, lat2, lng2]): return 0.0
    R = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2-lat1), math.radians(lng2-lng1)
    a = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return round(2*R*math.asin(math.sqrt(a)), 2)

def delivery_fee_paise(distance_km, rule=None):
    base = rule.base_paise if rule else 10000
    per_km = rule.per_km_paise if rule else 2000
    rnd = rule.round_to_paise if rule else 1000
    raw = base + per_km * max(0.0, distance_km)
    return int(round(raw / rnd) * rnd)

def shop_visible(shop, today=None):
    today = today or date.today()
    return shop.status == "approved" and shop.authorisation_expiry is not None and shop.authorisation_expiry >= today

def shop_deadline(created, open_hour=8, close_hour=20):
    """30 min of opening hours: if request arrives outside hours, clock starts
    at next opening; overflow past closing rolls to next opening."""
    created = aware(created)
    remaining = timedelta(minutes=30)
    cur = created
    for _ in range(7):
        open_t = cur.replace(hour=open_hour, minute=0, second=0, microsecond=0)
        close_t = cur.replace(hour=close_hour, minute=0, second=0, microsecond=0)
        if cur < open_t:
            cur = open_t
        if cur >= close_t:
            cur = open_t + timedelta(days=1); continue
        avail = close_t - cur
        if remaining <= avail:
            return cur + remaining
        remaining -= avail
        cur = open_t + timedelta(days=1)
    return cur + remaining

async def audit(session, actor, action, entity="", entity_id="", detail=""):
    session.add(AuditLog(actor_id=getattr(actor, "id", None), actor_role=getattr(actor, "role", None),
                         action=action, entity=entity, entity_id=str(entity_id), detail=detail))

async def notify(session, user_id, title, body="", order_id=None):
    if not user_id: return
    user = await session.get(User, user_id)
    channel = "mock"
    if user and user.push_token:
        channel = "expo"
        try:
            async with httpx.AsyncClient(timeout=3) as client:
                await client.post("https://exp.host/--/api/v2/push/send",
                    json={"to": user.push_token, "title": title, "body": body, "data": {"order_id": order_id}},
                    headers={"Accept": "application/json", "Content-Type": "application/json"})
        except Exception as e:
            log.warning("Expo push failed (mock fallback): %s", e); channel = "mock"
    else:
        log.info("PUSH MOCK user=%s %s %s", user_id, title, body)
    session.add(Notification(user_id=user_id, title=title, body=body, order_id=order_id, channel=channel))

async def reserve_stock(session, order):
    """Conditional atomic UPDATE per item: qty>=needed. No double-sell.
    Returns False (and caller rolls back) if any item insufficient."""
    for item in order.items:
        res = await session.execute(
            update(ShopStock)
            .where(ShopStock.shop_id == order.shop_id, ShopStock.product_id == item.product_id,
                   ShopStock.qty >= item.qty, ShopStock.out_of_stock == False)  # noqa: E712
            .values(qty=ShopStock.qty - item.qty))
        if res.rowcount != 1:
            return False
    order.stock_reserved = True
    return True

async def release_stock(session, order):
    if not order.stock_reserved:
        return
    for item in order.items:
        await session.execute(
            update(ShopStock)
            .where(ShopStock.shop_id == order.shop_id, ShopStock.product_id == item.product_id)
            .values(qty=ShopStock.qty + item.qty))
    order.stock_reserved = False

def send_sms_otp(phone, code):
    # MSG91 / Twilio keys documented in .env.example; without keys this is a mock.
    if os.getenv("MSG91_AUTH_KEY") or os.getenv("TWILIO_ACCOUNT_SID"):
        log.info("SMS provider configured; OTP dispatch to %s via provider adapter (not implemented for v1 mock)", phone)
    else:
        log.info("SMS MOCK OTP to %s", phone)
