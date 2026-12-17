import random, secrets
from datetime import datetime, timedelta, timezone, date
from fastapi import APIRouter, Depends, HTTPException, Request, Query
from fastapi.responses import FileResponse, Response
from sqlalchemy import select, func, delete
from sqlalchemy.ext.asyncio import AsyncSession
from .config import settings
from .db import get_session
from .models import *
from .schemas import *
from .security import require, current_user, optional_user, make_token, hash_code, hash_password, verify_password, valid_phone, norm_phone, verify_file_token
from .google_auth import verify_google_id_token, GoogleAuthError, configured_client_ids
from .serializers import *
from .services import haversine_km, delivery_fee_paise, shop_visible, shop_deadline, audit, notify, reserve_stock, release_stock, aware
from .sms import send_sms_otp, SmsError
from .storage import upload_urls, save_local, is_s3_configured
from .payments import adapter_status

router = APIRouter(prefix="/api/v1")
ANY = require("farmer", "shop", "driver", "admin")
FARMER = require("farmer"); SHOP = require("shop"); DRIVER = require("driver"); ADMIN = require("admin")

def now(): return datetime.now(timezone.utc)

async def enrich(session, o):
    farmer = await session.get(User, o.farmer_id); shop = await session.get(Shop, o.shop_id)
    village = await session.get(Village, o.village_id) if o.village_id else None
    driver = await session.get(Driver, o.driver_id) if o.driver_id else None
    return order_out(o, farmer, shop, village, driver)

async def get_order(session, oid):
    o = await session.get(Order, oid)
    if not o: raise HTTPException(404, "Order not found")
    return o

async def my_shop(session, user):
    s = (await session.execute(select(Shop).where(Shop.owner_id == user.id))).scalars().first()
    if not s: raise HTTPException(404, "Shop profile not registered")
    return s

async def my_driver(session, user):
    d = (await session.execute(select(Driver).where(Driver.user_id == user.id))).scalars().first()
    if not d: raise HTTPException(404, "Driver profile not registered")
    return d

async def transition(session, o, state, actor, detail=""):
    old = o.state; o.state = state; o.updated_at = now()
    await audit(session, actor, f"order.{state}", "order", o.id, detail or f"{old}->{state}")
    # notify farmer + shop owner + driver
    await notify(session, o.farmer_id, "Order update", f"Order {state}", o.id)
    shop = await session.get(Shop, o.shop_id)
    if shop and shop.owner_id and shop.owner_id != o.farmer_id:
        await notify(session, shop.owner_id, "Order update", f"Order {state}", o.id)
    if o.driver_id:
        drv = await session.get(Driver, o.driver_id)
        if drv and drv.user_id:
            await notify(session, drv.user_id, "Order update", f"Order {state}", o.id)

# ---- Auth ----
@router.post("/auth/otp/request")
async def otp_request(body: OtpRequest, session: AsyncSession = Depends(get_session)):
    phone = norm_phone(body.phone)
    if not valid_phone(phone): raise HTTPException(422, "Invalid Indian mobile number")
    since = now() - timedelta(hours=1)
    count = (await session.execute(select(func.count()).select_from(OtpCode).where(
        OtpCode.phone == phone, OtpCode.created_at >= since))).scalar()
    if count >= 10: raise HTTPException(429, "Too many OTP requests; try later")
    code = "123456" if settings.is_dev else f"{secrets.randbelow(900000)+100000}"
    session.add(OtpCode(phone=phone, code_hash=hash_code(phone, code), expires_at=now()+timedelta(minutes=5)))
    await session.commit()
    try:
        await send_sms_otp(phone, code)
    except SmsError as e:
        raise HTTPException(502, str(e))
    out = {"sent": True}
    if settings.is_dev: out["mock_otp"] = code
    return out

@router.post("/auth/otp/verify")
async def otp_verify(body: OtpVerify, session: AsyncSession = Depends(get_session)):
    phone = norm_phone(body.phone)
    if body.role not in ("farmer", "shop", "driver", "admin"): raise HTTPException(422, "Invalid role")
    if body.role == "admin" and phone not in [p.strip() for p in settings.admin_phones.split(",")]:
        raise HTTPException(403, "Phone is not an admin")
    otp = (await session.execute(select(OtpCode).where(OtpCode.phone == phone, OtpCode.consumed == False)  # noqa
           .order_by(OtpCode.created_at.desc()))).scalars().first()
    if not otp: raise HTTPException(401, "No OTP requested")
    if aware(otp.expires_at) < now(): raise HTTPException(401, "OTP expired")
    if otp.attempts >= 5: raise HTTPException(429, "Too many OTP attempts")
    if otp.code_hash != hash_code(phone, body.code):
        otp.attempts += 1; await session.commit(); raise HTTPException(401, "Wrong OTP")
    otp.consumed = True
    user = (await session.execute(select(User).where(User.phone == phone, User.role == body.role))).scalars().first()
    if not user:
        user = User(phone=phone, role=body.role, name=body.name or "", village_id=body.village_id)
        session.add(user); await session.flush()
    else:
        if body.name: user.name = body.name
        if body.village_id: user.village_id = body.village_id
        user.is_active = True
    await audit(session, user, "auth.login", "user", user.id)
    await session.commit(); await session.refresh(user)
    return {"access_token": make_token(user), "token_type": "bearer", "user": user_out(user)}

# ---- Phone + password / Google auth (SMS OTP above stays, parked on DLT) ----
_login_failures: dict[str, list] = {}

def _check_role(role, phone=None):
    if role not in ("farmer", "shop", "driver", "admin"): raise HTTPException(422, "Invalid role")
    if role == "admin" and phone not in [x.strip() for x in settings.admin_phones.split(",")]:
        raise HTTPException(403, "Phone is not an admin")

async def _auth_response(session, user, action):
    await audit(session, user, action, "user", user.id)
    await session.commit(); await session.refresh(user)
    return {"access_token": make_token(user), "token_type": "bearer", "user": user_out(user)}

@router.post("/auth/register", status_code=201)
async def register(body: RegisterIn, session: AsyncSession = Depends(get_session)):
    phone = norm_phone(body.phone)
    if not valid_phone(phone): raise HTTPException(422, "Invalid Indian mobile number")
    _check_role(body.role, phone)
    if len(body.password or "") < 6: raise HTTPException(422, "Password must be at least 6 characters")
    if not (body.name or "").strip(): raise HTTPException(422, "Name is required")
    existing = (await session.execute(select(User).where(
        User.phone == phone, User.role == body.role))).scalars().first()
    if existing: raise HTTPException(409, "This mobile number is already registered. Please log in.")
    user = User(phone=phone, role=body.role, name=body.name.strip(),
                village_id=body.village_id, password_hash=hash_password(body.password))
    session.add(user); await session.flush()
    return await _auth_response(session, user, "auth.register")

@router.post("/auth/login")
async def password_login(body: PasswordLoginIn, request: Request, session: AsyncSession = Depends(get_session)):
    phone = norm_phone(body.phone)
    _check_role(body.role, phone)
    key = f"{phone}:{body.role}"
    cutoff = now() - timedelta(minutes=15)
    failures = [t for t in _login_failures.get(key, []) if t > cutoff]
    _login_failures[key] = failures
    if len(failures) >= 10: raise HTTPException(429, "Too many login attempts; try again in 15 minutes")
    user = (await session.execute(select(User).where(
        User.phone == phone, User.role == body.role))).scalars().first()
    if not user or not verify_password(body.password or "", user.password_hash):
        failures.append(now()); _login_failures[key] = failures
        raise HTTPException(401, "Wrong mobile number or password")
    if not user.is_active: raise HTTPException(401, "Account is inactive")
    _login_failures.pop(key, None)
    return await _auth_response(session, user, "auth.login")

@router.post("/auth/google")
async def google_login(body: GoogleAuthIn, session: AsyncSession = Depends(get_session)):
    if not configured_client_ids():
        raise HTTPException(503, "Google sign-in is not configured yet")
    _check_role(body.role)
    try:
        claims = await verify_google_id_token(body.id_token)
    except GoogleAuthError as e:
        raise HTTPException(401, str(e))
    sub, email = claims["sub"], (claims.get("email") or "").lower() or None
    user = (await session.execute(select(User).where(
        User.google_sub == sub, User.role == body.role))).scalars().first()
    if not user and email:
        user = (await session.execute(select(User).where(
            User.email == email, User.role == body.role))).scalars().first()
    if not user:
        user = User(phone=None, role=body.role, name=claims.get("name") or "",
                    email=email, google_sub=sub)
        session.add(user); await session.flush()
    else:
        user.google_sub = sub
        if email: user.email = email
        if not user.name and claims.get("name"): user.name = claims["name"]
        user.is_active = True
    return await _auth_response(session, user, "auth.google_login")

@router.get("/me")
async def me(user: User = Depends(ANY)): return user_out(user)

@router.delete("/me")
async def delete_me(user: User = Depends(ANY), session: AsyncSession = Depends(get_session)):
    await audit(session, user, "account.delete", "user", user.id)
    user.is_active = False; user.name = ""; user.push_token = None; user.phone = f"deleted-{user.id[:8]}"
    await session.commit()
    return {"deleted": True}

@router.post("/me/push-token")
async def push_token(body: PushToken, user: User = Depends(ANY), session: AsyncSession = Depends(get_session)):
    user.push_token = body.token; await session.commit(); return {"saved": True}

@router.get("/app/version")
async def app_version():
    return {"min_version": settings.min_version, "latest_version": settings.latest_version}

@router.get("/payments/adapter/status")
async def payment_status(user: User = Depends(ANY)): return adapter_status()

# ---- Catalogue ----
@router.get("/villages")
async def villages(session: AsyncSession = Depends(get_session), limit: int = 500, offset: int = 0):
    rows = (await session.execute(select(Village).limit(limit).offset(offset))).scalars().all()
    return [village_out(v) for v in rows]

@router.get("/mandals")
async def mandals(session: AsyncSession = Depends(get_session)):
    rows = (await session.execute(select(Village.mandal).distinct())).scalars().all()
    return sorted(m for m in rows if m)

@router.get("/products/{product_id}")
async def product_detail(product_id: str, session: AsyncSession = Depends(get_session)):
    product = await session.get(Product, product_id)
    if not product: raise HTTPException(404, "Product not found")
    return product_out(product)

@router.get("/products")
async def products(session: AsyncSession = Depends(get_session), limit: int = 100, offset: int = 0, q: str = ""):
    stmt = select(Product)
    if q: stmt = stmt.where(Product.name.ilike(f"%{q}%"))
    rows = (await session.execute(stmt.limit(limit).offset(offset))).scalars().all()
    return [product_out(p) for p in rows]

@router.get("/products/{product_id}/shops")
async def product_shops(product_id: str, session: AsyncSession = Depends(get_session),
                        village_id: str = None, lat: float = None, lng: float = None):
    product = await session.get(Product, product_id)
    if not product: raise HTTPException(404, "Product not found")
    village = await session.get(Village, village_id) if village_id else None
    olat = lat if lat is not None else (village.lat if village else None)
    olng = lng if lng is not None else (village.lng if village else None)
    rows = (await session.execute(select(ShopStock, Shop).join(Shop, Shop.id == ShopStock.shop_id)
            .where(ShopStock.product_id == product_id))).all()
    out = []
    for st, shop in rows:
        if not shop_visible(shop): continue
        dist = haversine_km(olat, olng, shop.lat, shop.lng) if olat else 0.0
        out.append({"shop": shop_out_public(shop, dist), "stock": stock_out(st), "distance_km": dist, "distanceKm": dist,
                    "price_paise": st.price_paise, "qty": st.qty, "stock_updated_at": iso(st.updated_at)})
    out.sort(key=lambda x: x["distance_km"])
    return out

@router.get("/shops/nearby")
async def shops_nearby(session: AsyncSession = Depends(get_session),
                       lat: float = None, lng: float = None, village_id: str = None):
    village = await session.get(Village, village_id) if village_id else None
    olat = lat if lat is not None else (village.lat if village else None)
    olng = lng if lng is not None else (village.lng if village else None)
    shops = (await session.execute(select(Shop))).scalars().all()
    out = [shop_out_public(s, haversine_km(olat, olng, s.lat, s.lng) if olat else 0.0) for s in shops if shop_visible(s)]
    out.sort(key=lambda x: x["distance_km"])
    return out


@router.get("/shops/directory")
async def shops_directory(session: AsyncSession = Depends(get_session),
                          lat: float = None, lng: float = None, limit: int = 300, offset: int = 0):
    """All listings incl. unclaimed/pending (browsable, not orderable until
    claimed + licence-verified + approved)."""
    shops = (await session.execute(select(Shop))).scalars().all()
    out = [shop_out_public(s, haversine_km(lat, lng, s.lat, s.lng) if lat else 0.0) for s in shops]
    out.sort(key=lambda x: x["distance_km"])
    return out[offset:offset + limit]


@router.post("/delivery-fee/quote")
async def fee_quote(body: FeeQuote, session: AsyncSession = Depends(get_session)):
    shop = await session.get(Shop, body.shop_id)
    if not shop: raise HTTPException(404, "Shop not found")
    village = await session.get(Village, body.village_id) if body.village_id else None
    olat = body.lat if body.lat is not None else (village.lat if village else shop.lat)
    olng = body.lng if body.lng is not None else (village.lng if village else shop.lng)
    dist = haversine_km(shop.lat, shop.lng, olat, olng)
    rule = (await session.execute(select(FeeRule).where(FeeRule.active == True))).scalars().first()  # noqa
    fee = delivery_fee_paise(dist, rule)
    return {"fee_paise": fee, "feePaise": fee, "distance_km": dist}

# ---- Orders ----
@router.post("/orders", status_code=201)
async def create_order(body: OrderCreate, user: User = Depends(FARMER), session: AsyncSession = Depends(get_session)):
    if body.fulfilment not in ("pickup", "delivery"): raise HTTPException(422, "fulfilment must be pickup or delivery")
    if not body.items: raise HTTPException(422, "Order needs at least one item")
    shop = await session.get(Shop, body.shop_id)
    if not shop or not shop_visible(shop): raise HTTPException(404, "Shop not available (unapproved or authorisation expired)")
    village_id = body.village_id or user.village_id or shop.village_id
    items, total = [], 0
    for it in body.items:
        product = await session.get(Product, it.product_id)
        if not product: raise HTTPException(404, f"Product {it.product_id} not found")
        if product.availability_only:
            raise HTTPException(422, "Urea is availability-only; use Telangana Fertilizer Booking App or MeeSeva")
        if product.subsidised and body.fulfilment == "delivery":
            raise HTTPException(422, "Subsidised products are pickup-only; verify at shop")
        stock = (await session.execute(select(ShopStock).where(
            ShopStock.shop_id == shop.id, ShopStock.product_id == product.id))).scalars().first()
        if not stock: raise HTTPException(422, f"{product.name} not stocked by this shop")
        if product.mrp_paise is not None and stock.price_paise > product.mrp_paise: raise HTTPException(422, "Price above MRP")
        total += stock.price_paise * it.qty
        items.append(OrderItem(product_id=product.id, product_name=product.name, qty=it.qty,
                               price_paise=stock.price_paise, weight_kg=product.weight_kg))
    fee = 0
    if body.fulfilment == "delivery":
        village = await session.get(Village, village_id) if village_id else None
        dist = haversine_km(shop.lat, shop.lng, village.lat, village.lng) if village else 0
        rule = (await session.execute(select(FeeRule).where(FeeRule.active == True))).scalars().first()  # noqa
        fee = delivery_fee_paise(dist, rule)
    created = now()
    order = Order(farmer_id=user.id, shop_id=shop.id, village_id=village_id, fulfilment=body.fulfilment,
                  state="requested", address=body.address, item_total_paise=total, delivery_fee_paise=fee,
                  pickup_code=f"{random.randint(1000,9999)}", delivery_otp=f"{random.randint(1000,9999)}",
                  shop_deadline=shop_deadline(created, shop.open_hour, shop.close_hour), created_at=created)
    order.items = items
    session.add(order); await session.flush()
    await audit(session, user, "order.requested", "order", order.id)
    if shop.owner_id: await notify(session, shop.owner_id, "New order", "New order request", order.id)
    await session.commit(); await session.refresh(order)
    return await enrich(session, order)

@router.get("/orders")
async def list_orders(user: User = Depends(ANY), session: AsyncSession = Depends(get_session), limit: int = 100, offset: int = 0):
    stmt = select(Order).order_by(Order.created_at.desc()).limit(limit).offset(offset)
    if user.role == "farmer": stmt = stmt.where(Order.farmer_id == user.id)
    elif user.role == "shop":
        shop = await my_shop(session, user); stmt = stmt.where(Order.shop_id == shop.id)
    elif user.role == "driver":
        drv = await my_driver(session, user); stmt = stmt.where(Order.driver_id == drv.id)
    rows = (await session.execute(stmt)).scalars().all()
    return [await enrich(session, o) for o in rows]

@router.get("/driver/offers")
async def driver_offers(user: User = Depends(DRIVER), session: AsyncSession = Depends(get_session)):
    drv = await my_driver(session, user)
    if drv.status != "approved": raise HTTPException(403, "Driver not approved")
    rows = (await session.execute(select(Order).where(Order.state == "awaiting_driver",
            Order.driver_id == None))).scalars().all()  # noqa
    out = []
    for o in rows:
        weight = sum(i.weight_kg * i.qty for i in o.items)
        d = await enrich(session, o); d["weight_kg"] = weight; d["bags"] = sum(i.qty for i in o.items)
        d["capacity_fits"] = drv.capacity_kg >= weight
        out.append(d)
    return out

@router.get("/orders/{order_id}")
async def order_detail(order_id: str, user: User = Depends(ANY), session: AsyncSession = Depends(get_session)):
    o = await get_order(session, order_id)
    if user.role == "farmer" and o.farmer_id != user.id: raise HTTPException(403, "Not your order")
    if user.role == "shop":
        shop = await my_shop(session, user)
        if o.shop_id != shop.id: raise HTTPException(403, "Not your shop's order")
    if user.role == "driver" and o.driver_id:
        drv = await my_driver(session, user)
        if o.driver_id != drv.id: raise HTTPException(403, "Not your trip")
    return await enrich(session, o)

@router.post("/orders/{order_id}/accept")
async def accept_order(order_id: str, user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    shop = await my_shop(session, user); o = await get_order(session, order_id)
    if o.shop_id != shop.id: raise HTTPException(403, "Not your shop's order")
    if o.state != "requested": raise HTTPException(409, f"Cannot accept order in state {o.state}")
    if not await reserve_stock(session, o):
        await session.rollback(); raise HTTPException(409, "Insufficient stock to reserve")
    await transition(session, o, "accepted", user)
    if o.fulfilment == "delivery":
        o.driver_deadline = now() + timedelta(minutes=30)
        await transition(session, o, "awaiting_driver", user)
    else:
        o.payment_deadline = now() + timedelta(minutes=60)
        await transition(session, o, "awaiting_payment", user)
    await session.commit(); await session.refresh(o)
    return await enrich(session, o)

@router.post("/orders/{order_id}/reject")
async def reject_order(order_id: str, body: RejectIn, user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    shop = await my_shop(session, user); o = await get_order(session, order_id)
    if o.shop_id != shop.id: raise HTTPException(403, "Not your shop's order")
    if o.state != "requested": raise HTTPException(409, f"Cannot reject order in state {o.state}")
    o.reject_reason = body.reason
    await release_stock(session, o)
    await transition(session, o, "rejected", user, body.reason)
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/cancel")
async def cancel_order(order_id: str, user: User = Depends(FARMER), session: AsyncSession = Depends(get_session)):
    o = await get_order(session, order_id)
    if o.farmer_id != user.id: raise HTTPException(403, "Not your order")
    if o.state not in ("requested", "accepted", "awaiting_driver", "awaiting_payment"):
        raise HTTPException(409, f"Cannot cancel order in state {o.state}")
    await release_stock(session, o)
    await transition(session, o, "cancelled", user)
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/switch-to-pickup")
async def switch_pickup(order_id: str, user: User = Depends(FARMER), session: AsyncSession = Depends(get_session)):
    o = await get_order(session, order_id)
    if o.farmer_id != user.id: raise HTTPException(403, "Not your order")
    if o.state != "awaiting_driver": raise HTTPException(409, "Only awaiting_driver orders can switch to pickup")
    o.fulfilment = "pickup"; o.delivery_fee_paise = 0; o.driver_timeout_offer = False
    o.payment_deadline = now() + timedelta(minutes=60)
    await transition(session, o, "awaiting_payment", user, "switched to pickup")
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/driver-accept")
async def driver_accept(order_id: str, user: User = Depends(DRIVER), session: AsyncSession = Depends(get_session)):
    drv = await my_driver(session, user)
    if drv.status != "approved": raise HTTPException(403, "Driver not approved")
    o = await get_order(session, order_id)
    if o.state != "awaiting_driver" or o.driver_id: raise HTTPException(409, "Trip not available")
    weight = sum(i.weight_kg * i.qty for i in o.items)
    if drv.capacity_kg < weight:
        raise HTTPException(422, f"Vehicle capacity {drv.capacity_kg}kg cannot carry {weight}kg")
    o.driver_id = drv.id; o.driver_timeout_offer = False
    o.payment_deadline = now() + timedelta(minutes=60)
    await transition(session, o, "awaiting_payment", user, "driver accepted before payment")
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/pay")
async def pay_order(order_id: str, body: PayIn, user: User = Depends(FARMER), session: AsyncSession = Depends(get_session)):
    o = await get_order(session, order_id)
    if o.farmer_id != user.id: raise HTTPException(403, "Not your order")
    if o.state != "awaiting_payment":
        raise HTTPException(409, "Payment is only allowed after shop accepts and (for delivery) a driver accepts")
    if body.method not in ("upi", "cash"): raise HTTPException(422, "method must be upi or cash")
    if body.method == "cash" and o.fulfilment != "pickup": raise HTTPException(422, "Cash is pickup only")
    o.payment_method = body.method; o.payment_declared = True
    await audit(session, user, "order.payment_declared", "order", o.id, body.method)
    shop = await session.get(Shop, o.shop_id)
    if shop and shop.owner_id: await notify(session, shop.owner_id, "Payment declared", body.method, o.id)
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/confirm-payment")
async def confirm_payment(order_id: str, user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    shop = await my_shop(session, user); o = await get_order(session, order_id)
    if o.shop_id != shop.id: raise HTTPException(403, "Not your shop's order")
    if o.state != "awaiting_payment" or not o.payment_declared:
        raise HTTPException(409, "Farmer has not declared payment yet")
    await transition(session, o, "paid", user)
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/ready")
async def ready_order(order_id: str, body: ReadyIn, user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    shop = await my_shop(session, user); o = await get_order(session, order_id)
    if o.shop_id != shop.id: raise HTTPException(403, "Not your shop's order")
    if o.state != "paid": raise HTTPException(409, f"Cannot mark ready from {o.state}")
    if body.bill_photo_url: o.bill_photo_url = body.bill_photo_url
    await transition(session, o, "ready", user)
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/collect")
async def collect_order(order_id: str, body: CollectIn, user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    shop = await my_shop(session, user); o = await get_order(session, order_id)
    if o.shop_id != shop.id: raise HTTPException(403, "Not your shop's order")
    if o.state != "ready": raise HTTPException(409, f"Cannot collect from {o.state}")
    if body.code != o.pickup_code: raise HTTPException(422, "Wrong pickup/driver code")
    await transition(session, o, "collected" if o.fulfilment == "pickup" else "out_for_delivery", user)
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/deliver")
async def deliver_order(order_id: str, body: DeliverIn, user: User = Depends(DRIVER), session: AsyncSession = Depends(get_session)):
    drv = await my_driver(session, user); o = await get_order(session, order_id)
    if o.driver_id != drv.id: raise HTTPException(403, "Not your trip")
    if o.state != "out_for_delivery": raise HTTPException(409, f"Cannot deliver from {o.state}")
    if body.otp != o.delivery_otp: raise HTTPException(422, "Wrong farmer delivery OTP")
    o.fee_received = body.fee_received
    await transition(session, o, "delivered", user, f"fee_received={body.fee_received}")
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/rate")
async def rate_order(order_id: str, body: RateIn, user: User = Depends(FARMER), session: AsyncSession = Depends(get_session)):
    o = await get_order(session, order_id)
    if o.farmer_id != user.id: raise HTTPException(403, "Not your order")
    if o.state not in ("collected", "delivered"): raise HTTPException(409, "Rate after collection/delivery")
    o.rating = body.stars; o.rating_comment = body.comment
    await audit(session, user, "order.rated", "order", o.id, str(body.stars))
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/dispute")
async def dispute_order(order_id: str, body: DisputeIn, user: User = Depends(FARMER), session: AsyncSession = Depends(get_session)):
    o = await get_order(session, order_id)
    if o.farmer_id != user.id: raise HTTPException(403, "Not your order")
    if o.state not in ("paid", "ready", "collected", "out_for_delivery", "delivered"):
        raise HTTPException(409, f"Cannot dispute from {o.state}")
    o.previous_state = o.state; o.dispute_reason = body.reason
    session.add(Dispute(order_id=o.id, reason=body.reason))
    await transition(session, o, "disputed", user, body.reason)
    await session.commit(); return await enrich(session, o)

@router.post("/orders/{order_id}/report")
async def report_order(order_id: str, body: ReportIn, user: User = Depends(DRIVER), session: AsyncSession = Depends(get_session)):
    drv = await my_driver(session, user); o = await get_order(session, order_id)
    if o.driver_id != drv.id: raise HTTPException(403, "Not your trip")
    if body.kind not in ("damage", "farmer_unavailable"): raise HTTPException(422, "Invalid report kind")
    o.report_kind = body.kind; o.report_note = body.note
    await audit(session, user, "order.report", "order", o.id, body.kind)
    await session.commit(); return await enrich(session, o)

# ---- Shop ----
@router.post("/shops/register", status_code=201)
async def shop_register(body: ShopRegister, user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    existing = (await session.execute(select(Shop).where(Shop.owner_id == user.id))).scalars().first()
    if existing: raise HTTPException(409, "Shop already registered")
    expiry = date.fromisoformat(body.authorisation_expiry) if body.authorisation_expiry else None
    shop = Shop(owner_id=user.id, name=body.name, village_id=body.village_id, authorisation_no=body.authorisation_no,
                authorisation_expiry=expiry, upi_id=body.upi_id, phone=body.phone or user.phone,
                opening_hours=body.opening_hours, open_hour=body.open_hour, close_hour=body.close_hour,
                document_url=body.document_url, lat=body.lat, lng=body.lng, status="pending")
    session.add(shop); await session.flush()
    await audit(session, user, "shop.register", "shop", shop.id)
    await session.commit(); await session.refresh(shop)
    return shop_out(shop)

@router.get("/shops/me")
async def shop_me(user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    return shop_out(await my_shop(session, user))

@router.patch("/shops/me")
async def shop_patch(body: ShopPatch, user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    shop = await my_shop(session, user)
    for k, v in body.model_dump(exclude_none=True).items(): setattr(shop, k, v)
    await audit(session, user, "shop.patch", "shop", shop.id)
    await session.commit(); return shop_out(shop)

@router.get("/shops/me/stock")
async def shop_stock(user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    shop = await my_shop(session, user)
    rows = (await session.execute(select(ShopStock).where(ShopStock.shop_id == shop.id))).scalars().all()
    return [stock_out(r) for r in rows]

@router.put("/shops/me/stock/{product_id}")
async def shop_stock_put(product_id: str, body: StockPut, user: User = Depends(SHOP), session: AsyncSession = Depends(get_session)):
    shop = await my_shop(session, user)
    product = await session.get(Product, product_id)
    if not product: raise HTTPException(404, "Product not found")
    if body.price_paise > product.mrp_paise:
        raise HTTPException(422, f"Price above MRP ({product.mrp_paise} paise)")
    st = (await session.execute(select(ShopStock).where(ShopStock.shop_id == shop.id,
          ShopStock.product_id == product_id))).scalars().first()
    if not st:
        st = ShopStock(shop_id=shop.id, product_id=product_id); session.add(st)
    st.qty = body.qty; st.price_paise = body.price_paise; st.out_of_stock = body.out_of_stock; st.updated_at = now()
    await audit(session, user, "shop.stock_update", "shop_stock", f"{shop.id}:{product_id}", f"qty={body.qty} price={body.price_paise}")
    await session.commit(); await session.refresh(st)
    return stock_out(st)

@router.get("/shops/{shop_id}")
async def shop_detail(shop_id: str, user: User = Depends(optional_user), session: AsyncSession = Depends(get_session)):
    shop = await session.get(Shop, shop_id)
    if not shop: raise HTTPException(404, "Shop not found")
    # Directory listings (incl. unclaimed/pending) are browsable by guests;
    # ordering still requires approved + unexpired authorisation.
    if user and (user.role == "admin" or shop.owner_id == user.id):
        return shop_out(shop)
    return shop_out_public(shop)

# ---- Driver ----
@router.post("/drivers/register", status_code=201)
async def driver_register(body: DriverRegister, user: User = Depends(DRIVER), session: AsyncSession = Depends(get_session)):
    existing = (await session.execute(select(Driver).where(Driver.user_id == user.id))).scalars().first()
    if existing: raise HTTPException(409, "Driver already registered")
    drv = Driver(user_id=user.id, name=body.name or user.name, phone=user.phone, vehicle_type=body.vehicle_type,
                 capacity_kg=body.capacity_kg, licence_photo_url=body.licence_photo_url,
                 village_id=body.village_id, status="pending")
    session.add(drv); await session.flush()
    await audit(session, user, "driver.register", "driver", drv.id)
    await session.commit(); await session.refresh(drv)
    return driver_out(drv)

@router.get("/drivers/me")
async def driver_me(user: User = Depends(DRIVER), session: AsyncSession = Depends(get_session)):
    return driver_out(await my_driver(session, user))

@router.patch("/drivers/me")
async def driver_patch(body: DriverPatch, user: User = Depends(DRIVER), session: AsyncSession = Depends(get_session)):
    drv = await my_driver(session, user)
    for k, v in body.model_dump(exclude_none=True).items(): setattr(drv, k, v)
    await audit(session, user, "driver.patch", "driver", drv.id)
    await session.commit(); return driver_out(drv)

# ---- Admin ----
@router.get("/admin/shops")
async def admin_shops(user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session), status: str = None):
    stmt = select(Shop)
    if status: stmt = stmt.where(Shop.status == status)
    return [shop_out(s) for s in (await session.execute(stmt)).scalars().all()]

async def _admin_shop_status(shop_id, status, user, session):
    shop = await session.get(Shop, shop_id)
    if not shop: raise HTTPException(404, "Shop not found")
    shop.status = status
    await audit(session, user, f"admin.shop_{status}", "shop", shop.id)
    if shop.owner_id: await notify(session, shop.owner_id, "Shop status", status)
    await session.commit(); return shop_out(shop)

@router.post("/admin/shops/{shop_id}/approve")
async def admin_shop_approve(shop_id: str, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    return await _admin_shop_status(shop_id, "approved", user, session)

@router.post("/admin/shops/{shop_id}/suspend")
async def admin_shop_suspend(shop_id: str, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    return await _admin_shop_status(shop_id, "suspended", user, session)

@router.get("/admin/drivers")
async def admin_drivers(user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session), status: str = None):
    stmt = select(Driver)
    if status: stmt = stmt.where(Driver.status == status)
    return [driver_out(d) for d in (await session.execute(stmt)).scalars().all()]

async def _admin_driver_status(driver_id, status, user, session):
    drv = await session.get(Driver, driver_id)
    if not drv: raise HTTPException(404, "Driver not found")
    drv.status = status
    await audit(session, user, f"admin.driver_{status}", "driver", drv.id)
    if drv.user_id: await notify(session, drv.user_id, "Driver status", status)
    await session.commit(); return driver_out(drv)

@router.post("/admin/drivers/{driver_id}/approve")
async def admin_driver_approve(driver_id: str, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    return await _admin_driver_status(driver_id, "approved", user, session)

@router.post("/admin/drivers/{driver_id}/suspend")
async def admin_driver_suspend(driver_id: str, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    return await _admin_driver_status(driver_id, "suspended", user, session)

@router.post("/admin/products", status_code=201)
async def admin_product_create(body: ProductIn, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    p = Product(**body.model_dump()); session.add(p); await session.flush()
    await audit(session, user, "admin.product_create", "product", p.id)
    await session.commit(); await session.refresh(p); return product_out(p)

@router.patch("/admin/products/{product_id}")
async def admin_product_patch(product_id: str, body: ProductIn, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    p = await session.get(Product, product_id)
    if not p: raise HTTPException(404, "Product not found")
    for k, v in body.model_dump().items(): setattr(p, k, v)
    await audit(session, user, "admin.product_update", "product", p.id)
    await session.commit(); return product_out(p)

@router.delete("/admin/products/{product_id}")
async def admin_product_delete(product_id: str, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    p = await session.get(Product, product_id)
    if not p: raise HTTPException(404, "Product not found")
    await audit(session, user, "admin.product_delete", "product", p.id)
    await session.delete(p); await session.commit(); return {"deleted": True}

@router.get("/admin/products")
async def admin_products(user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    return [product_out(p) for p in (await session.execute(select(Product))).scalars().all()]

@router.post("/admin/villages", status_code=201)
async def admin_village_create(body: VillageIn, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    v = Village(**body.model_dump()); session.add(v); await session.flush()
    await audit(session, user, "admin.village_create", "village", v.id)
    await session.commit(); await session.refresh(v); return village_out(v)

@router.patch("/admin/villages/{village_id}")
async def admin_village_patch(village_id: str, body: VillageIn, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    v = await session.get(Village, village_id)
    if not v: raise HTTPException(404, "Village not found")
    for k, val in body.model_dump().items(): setattr(v, k, val)
    await audit(session, user, "admin.village_update", "village", v.id)
    await session.commit(); return village_out(v)

@router.delete("/admin/villages/{village_id}")
async def admin_village_delete(village_id: str, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    v = await session.get(Village, village_id)
    if not v: raise HTTPException(404, "Village not found")
    await audit(session, user, "admin.village_delete", "village", v.id)
    await session.delete(v); await session.commit(); return {"deleted": True}

@router.get("/admin/villages")
async def admin_villages(user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    return [village_out(v) for v in (await session.execute(select(Village))).scalars().all()]

@router.get("/admin/fee-rules")
async def admin_fee_rules(user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    rows = (await session.execute(select(FeeRule))).scalars().all()
    return [{"id": r.id, "base_paise": r.base_paise, "per_km_paise": r.per_km_paise,
             "round_to_paise": r.round_to_paise, "active": r.active} for r in rows]

@router.post("/admin/fee-rules", status_code=201)
async def admin_fee_rule_create(body: FeeRuleIn, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    r = FeeRule(**body.model_dump()); session.add(r); await session.flush()
    await audit(session, user, "admin.fee_rule_create", "fee_rule", r.id)
    await session.commit(); await session.refresh(r)
    return {"id": r.id, "base_paise": r.base_paise, "per_km_paise": r.per_km_paise, "round_to_paise": r.round_to_paise, "active": r.active}

@router.patch("/admin/fee-rules/{rule_id}")
async def admin_fee_rule_patch(rule_id: str, body: FeeRuleIn, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    r = await session.get(FeeRule, rule_id)
    if not r: raise HTTPException(404, "Fee rule not found")
    for k, v in body.model_dump().items(): setattr(r, k, v)
    await audit(session, user, "admin.fee_rule_update", "fee_rule", r.id)
    await session.commit()
    return {"id": r.id, "base_paise": r.base_paise, "per_km_paise": r.per_km_paise, "round_to_paise": r.round_to_paise, "active": r.active}

@router.delete("/admin/fee-rules/{rule_id}")
async def admin_fee_rule_delete(rule_id: str, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    r = await session.get(FeeRule, rule_id)
    if not r: raise HTTPException(404, "Fee rule not found")
    await audit(session, user, "admin.fee_rule_delete", "fee_rule", r.id)
    await session.delete(r); await session.commit(); return {"deleted": True}

@router.get("/admin/orders")
async def admin_orders(user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session), limit: int = 100, offset: int = 0):
    rows = (await session.execute(select(Order).order_by(Order.created_at.desc()).limit(limit).offset(offset))).scalars().all()
    return [await enrich(session, o) for o in rows]

@router.get("/admin/disputes")
async def admin_disputes(user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    rows = (await session.execute(select(Dispute).order_by(Dispute.created_at.desc()))).scalars().all()
    return [{"id": d.id, "order_id": d.order_id, "reason": d.reason, "status": d.status,
             "resolution": d.resolution, "created_at": iso(d.created_at)} for d in rows]

@router.post("/admin/disputes/{dispute_id}/resolve")
async def admin_dispute_resolve(dispute_id: str, body: ResolveIn, user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session)):
    d = await session.get(Dispute, dispute_id)
    if not d: raise HTTPException(404, "Dispute not found")
    d.status = "resolved"; d.resolution = body.resolution
    o = await session.get(Order, d.order_id)
    if o and o.state == "disputed" and o.previous_state:
        o.state = o.previous_state
    await audit(session, user, "admin.dispute_resolve", "dispute", d.id, body.resolution)
    await session.commit()
    return {"id": d.id, "order_id": d.order_id, "status": d.status, "resolution": d.resolution}

@router.get("/admin/audit-log")
async def admin_audit(user: User = Depends(ADMIN), session: AsyncSession = Depends(get_session), limit: int = 200, offset: int = 0):
    rows = (await session.execute(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).offset(offset))).scalars().all()
    return [{"id": a.id, "actor_id": a.actor_id, "actor_role": a.actor_role, "action": a.action,
             "entity": a.entity, "entity_id": a.entity_id, "detail": a.detail, "created_at": iso(a.created_at)} for a in rows]

# ---- Uploads (private) ----
@router.post("/uploads")
async def create_upload(body: UploadIn, user: User = Depends(ANY), session: AsyncSession = Depends(get_session)):
    up = Upload(owner_id=user.id, filename=body.filename, content_type=body.content_type)
    session.add(up); await session.flush()
    upload_url, file_url = upload_urls(up.id)
    await audit(session, user, "upload.create", "upload", up.id, body.filename)
    await session.commit()
    return {"id": up.id, "upload_url": upload_url, "file_url": file_url,
            "storage": "s3" if is_s3_configured() else "local-mock"}

@router.put("/uploads/{upload_id}/content")
async def upload_content(upload_id: str, request: Request, token: str = "", session: AsyncSession = Depends(get_session)):
    if not verify_file_token(upload_id, token): raise HTTPException(403, "Invalid upload token")
    up = await session.get(Upload, upload_id)
    if not up: raise HTTPException(404, "Upload not found")
    data = await request.body()
    up.stored_path = save_local(upload_id, up.filename, data)
    await session.commit()
    _, file_url = upload_urls(upload_id)
    return {"stored": True, "bytes": len(data), "file_url": file_url}

@router.get("/files/{upload_id}")
async def download_file(upload_id: str, token: str = "", session: AsyncSession = Depends(get_session)):
    if not verify_file_token(upload_id, token): raise HTTPException(403, "Invalid file token")
    up = await session.get(Upload, upload_id)
    if not up or not up.stored_path: raise HTTPException(404, "File not found")
    return FileResponse(up.stored_path, media_type=up.content_type, filename=up.filename)
