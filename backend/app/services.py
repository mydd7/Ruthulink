import asyncio, logging, math, os
from datetime import datetime, timedelta, timezone, date
import httpx
from sqlalchemy import event, select, update
from sqlalchemy.orm import Session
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

# Two-wheeler trips (#53): small seed/pesticide orders only. The cap is
# enforced server-side on driver register/patch so a bike cannot declare
# trolley capacity and take bag orders it cannot carry safely.
VEHICLE_CAPACITY_CAPS_KG = {"Two-wheeler": 40.0}

def vehicle_capacity_error(vehicle_type, capacity_kg):
    cap = VEHICLE_CAPACITY_CAPS_KG.get((vehicle_type or "").strip())
    if cap is not None and capacity_kg is not None and capacity_kg > cap:
        return f"{vehicle_type} capacity cannot exceed {cap:g}kg"
    return None

def delivery_fee_paise(distance_km, rule=None, weight_kg=None):
    base = rule.base_paise if rule else 10000
    per_km = rule.per_km_paise if rule else 2000
    rnd = rule.round_to_paise if rule else 1000
    if not rnd or rnd <= 0: rnd = 1000  # legacy/bad fee rule must not 500
    # Light-order rule (#53): only when admin has set a light base fee.
    # Unset (None) = standard fee for every order; no invented discount.
    light_base = getattr(rule, "light_base_paise", None) if rule else None
    light_max = getattr(rule, "light_max_kg", None) if rule else None
    if (light_base is not None and weight_kg is not None and light_max
            and 0 < weight_kg <= light_max):
        base = light_base
    raw = base + per_km * max(0.0, distance_km)
    return int(round(raw / rnd) * rnd)

def shop_visible(shop, today=None):
    today = today or date.today()
    return shop.status == "approved" and shop.authorisation_expiry is not None and shop.authorisation_expiry >= today

def shop_orderable(shop, today=None):
    """Visible is not enough to take money: an unclaimed listing has no owner
    to accept/pay, and a closed shop must not receive orders."""
    return shop_visible(shop, today) and shop.owner_id is not None and bool(shop.is_open)

def shop_deadline(created, open_hour=8, close_hour=20):
    """30 min of opening hours: if request arrives outside hours, clock starts
    at next opening; overflow past closing rolls to next opening."""
    # open_hour/close_hour are shop-local (IST) hours; created is UTC.
    # Computing in UTC shifted the accept window by 5.5 hours.
    from zoneinfo import ZoneInfo
    ist = ZoneInfo("Asia/Kolkata")
    if not (0 <= open_hour <= 23) or not (1 <= close_hour <= 24) or close_hour <= open_hour:
        open_hour, close_hour = 8, 20
    created = aware(created).astimezone(ist)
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
            return (cur + remaining).astimezone(timezone.utc)
        remaining -= avail
        cur = open_t + timedelta(days=1)
    return (cur + remaining).astimezone(timezone.utc)

async def audit(session, actor, action, entity="", entity_id="", detail=""):
    session.add(AuditLog(actor_id=getattr(actor, "id", None), actor_role=getattr(actor, "role", None),
                         action=action, entity=entity, entity_id=str(entity_id), detail=detail))

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
EXPO_BATCH = 100  # Expo accepts up to 100 messages per request

# Android 8+ takes sound/importance from the channel, and Expo does NOT show
# a push whose channelId the app never created. So a channel is only sent
# for apps known to create it: the shop app creates "orders" at startup
# (apps/shop/src/alerts.ts). Other roles get Expo's default channel unless
# the caller names one their app creates (driver new-trip alerts pass
# "trips", created in apps/delivery/src/alerts.ts). priority "high" lets FCM
# wake a dozing phone for an alert instead of batching it.
ROLE_DEFAULT_CHANNEL = {"shop": "orders"}

def expo_push_message(token, title, body="", order_id=None, *, sound=False, channel_id=None, kind=None):
    msg = {"to": token, "title": title, "body": body,
           "data": {"order_id": order_id, **({"kind": kind} if kind else {})}}
    if sound:
        msg["sound"] = "default"; msg["priority"] = "high"
    if channel_id:
        msg["channelId"] = channel_id
    return msg

async def notify(session, user_id, title, body="", order_id=None, sound=None, channel_id=None, kind=None):
    """Record a notification and queue its push. Order state-change
    notifications go through the outbox consumer (#80); a few direct
    call sites remain in phase 1 (new-trip alert, driver reports,
    trip released, arriving) and still call this directly. sound/channel_id default per
    role (shop alerts ring on "orders"). Pushes are sent only after the
    session commits (see _after_commit), in batches and off the request
    path: a slow Expo call can't hold the caller's transaction open, and a
    rolled-back change never sends a phantom alert."""
    if not user_id: return
    user = await session.get(User, user_id)
    channel = "mock"
    if user and user.push_token:
        channel = "expo"
        role_channel = ROLE_DEFAULT_CHANNEL.get(user.role)
        if channel_id is None: channel_id = role_channel
        if sound is None: sound = role_channel is not None
        session.info.setdefault(PENDING_PUSH_KEY, []).append(
            expo_push_message(user.push_token, title, body, order_id,
                              sound=sound, channel_id=channel_id, kind=kind))
    else:
        log.info("PUSH MOCK user=%s %s %s", user_id, title, body)
    session.add(Notification(user_id=user_id, title=title, body=body, order_id=order_id, channel=channel))

PENDING_PUSH_KEY = "rythulink_pending_push"
_push_tasks: set = set()  # keep references so tasks aren't garbage-collected

async def send_push_batch(messages):
    """POST queued messages to Expo, EXPO_BATCH per request. Never raises."""
    for i in range(0, len(messages), EXPO_BATCH):
        chunk = messages[i:i + EXPO_BATCH]
        try:
            async with httpx.AsyncClient(timeout=5) as client:
                await client.post(EXPO_PUSH_URL, json=chunk,
                                  headers={"Accept": "application/json", "Content-Type": "application/json"})
        except Exception as e:
            log.warning("Expo push failed for %d message(s): %s", len(chunk), e)

def _after_commit(sync_session):
    messages = sync_session.info.pop(PENDING_PUSH_KEY, None)
    if not messages: return
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        log.warning("No event loop to send %d push(es)", len(messages)); return
    task = loop.create_task(send_push_batch(messages))
    _push_tasks.add(task); task.add_done_callback(_push_tasks.discard)

def _after_rollback(sync_session):
    sync_session.info.pop(PENDING_PUSH_KEY, None)

event.listen(Session, "after_commit", _after_commit)
event.listen(Session, "after_rollback", _after_rollback)

async def drain_pushes():
    """Wait for pushes already handed to the event loop (tests, shutdown)."""
    while _push_tasks:
        await asyncio.gather(*list(_push_tasks), return_exceptions=True)

async def reserve_stock(session, order):
    """Conditional atomic UPDATE per item: qty>=needed. No double-sell.
    Returns False (and caller rolls back) if any item insufficient."""
    needed = {}
    for item in order.items:
        needed[item.product_id] = needed.get(item.product_id, 0) + item.qty
    for product_id, qty in needed.items():
        res = await session.execute(
            update(ShopStock)
            .where(ShopStock.shop_id == order.shop_id, ShopStock.product_id == product_id,
                   ShopStock.qty >= qty, ShopStock.out_of_stock == False)  # noqa: E712
            .values(qty=ShopStock.qty - qty)
            .execution_options(synchronize_session=False))
        if res.rowcount != 1:
            return False
    order.stock_reserved = True
    return True

async def release_stock(session, order):
    if not order.stock_reserved:
        return
    needed = {}
    for item in order.items:
        needed[item.product_id] = needed.get(item.product_id, 0) + item.qty
    for product_id, qty in needed.items():
        await session.execute(
            update(ShopStock)
            .where(ShopStock.shop_id == order.shop_id, ShopStock.product_id == product_id)
            .values(qty=ShopStock.qty + qty)
            .execution_options(synchronize_session=False))
    order.stock_reserved = False
