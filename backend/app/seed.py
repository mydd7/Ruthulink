"""Idempotent demo seed: 12 products, 6 shops (s6 expired), 5 villages,
3 drivers, 10 farmers. Mirrors packages/api/src/demo.ts ids/names/phones.
Run: python -m app.seed"""
import asyncio
from datetime import date
from sqlalchemy import select
from .db import SessionLocal, init_db
from .models import User, Village, Product, Shop, ShopStock, Driver, FeeRule

VILLAGES = [
    ("v1", "Demo Rampur", "డెమో రాంపూర్", 17.10, 78.40),
    ("v2", "Demo Kothapalli", "డెమో కొత్తపల్లి", 17.14, 78.44),
    ("v3", "Demo Lingapur", "డెమో లింగాపూర్", 17.06, 78.36),
    ("v4", "Demo Chintal", "డెమో చింతల్", 17.18, 78.38),
    ("v5", "Demo Vemulawada Road", "డెమో వేములవాడ రోడ్", 17.12, 78.50),
]
# id, name, name_te, category, weight, mrp rupees, subsidised, availability_only
PRODUCTS = [
    ("p1", "Urea 45kg", "యూరియా 45 కిలోలు", "fertiliser", 45, 266, True, True),
    ("p2", "DAP 50kg", "DAP 50 కిలోలు", "fertiliser", 50, 1350, True, False),
    ("p3", "NPK 20:20:0 50kg", "NPK 20:20:0 50 కిలోలు", "fertiliser", 50, 1450, True, False),
    ("p4", "MOP Potash 50kg", "MOP పొటాష్ 50 కిలోలు", "fertiliser", 50, 1700, True, False),
    ("p5", "SSP 50kg", "SSP 50 కిలోలు", "fertiliser", 50, 560, True, False),
    ("p6", "Zinc Sulphate 10kg", "జింక్ సల్ఫేట్ 10 కిలోలు", "fertiliser", 10, 480, False, False),
    ("p7", "Neem Cake 25kg", "వేప పిండి 25 కిలోలు", "organic", 25, 900, False, False),
    ("p8", "Vermicompost 25kg", "వానపాము ఎరువు 25 కిలోలు", "organic", 25, 650, False, False),
    ("p9", "Paddy Seed MTU-1010 10kg", "వరి విత్తనం MTU-1010 10 కిలోలు", "seed", 10, 750, False, False),
    ("p10", "Cotton Seed Bt 450g", "పత్తి విత్తనం Bt 450 గ్రా", "seed", 1, 930, False, False),
    ("p11", "Chlorpyrifos 1L (demo)", "క్లోర్‌పైరిఫాస్ 1 లీ (డెమో)", "pesticide", 1, 620, False, False),
    ("p12", "Hand Sprayer 16L", "చేతి స్ప్రేయర్ 16 లీ", "tools", 4, 1800, False, False),
]
SHOPS = [
    ("s1", "Demo Sri Sai Fertilisers", "v1", "2027-03-31"),
    ("s2", "Demo Kisan Agro Centre", "v2", "2027-03-31"),
    ("s3", "Demo Rythu Seva Kendra", "v3", "2027-03-31"),
    ("s4", "Demo Green Valley Agro", "v4", "2027-03-31"),
    ("s5", "Demo Annapurna Traders", "v5", "2027-03-31"),
    ("s6", "Demo Expired Licence Shop", "v1", "2024-01-01"),
]
DRIVERS = [
    ("d1", "Demo Driver Raju", "9000000011", "Tractor trolley", 1000, True, "v1"),
    ("d2", "Demo Driver Imran", "9000000012", "Mini truck", 750, True, "v2"),
    ("d3", "Demo Driver Srinu", "9000000013", "Auto rickshaw", 300, False, "v3"),
]

async def _user(session, uid, phone, role, name, village_id=None):
    u = await session.get(User, uid)
    if not u:
        u = (await session.execute(select(User).where(User.phone == phone, User.role == role))).scalars().first()
    if not u:
        u = User(id=uid, phone=phone, role=role, name=name, village_id=village_id); session.add(u)
    else:
        u.name = name; u.village_id = village_id or u.village_id; u.is_active = True
    return u

async def seed(session):
    for vid, name, te, lat, lng in VILLAGES:
        if not await session.get(Village, vid):
            session.add(Village(id=vid, name=name, name_te=te, mandal="Demo Mandal", lat=lat, lng=lng))
    for pid, name, te, cat, wt, mrp, sub, avail in PRODUCTS:
        if not await session.get(Product, pid):
            session.add(Product(id=pid, name=name, name_te=te, category=cat, unit="bag", weight_kg=wt,
                                mrp_paise=mrp*100, subsidised=sub, availability_only=avail,
                                description=f"{name} — demo product. Follow label instructions and soil test advice."))
    await session.flush()
    shop_owner = await _user(session, "u-shop1", "9000000000", "shop", "Demo Sri Sai Fertilisers")
    await _user(session, "u-admin", "9000000099", "admin", "Demo Admin")
    for i in range(10):
        await _user(session, f"f{i+1}", f"90000000{20+i}", "farmer", f"Demo Farmer {i+1}", VILLAGES[i % 5][0])
    village_map = {v[0]: v for v in VILLAGES}
    for sid, name, vid, expiry in SHOPS:
        shop = await session.get(Shop, sid)
        if not shop:
            v = village_map[vid]
            shop = Shop(id=sid, owner_id=shop_owner.id if sid == "s1" else None, name=name, village_id=vid,
                        authorisation_no=f"DEMO-TS-{sid.upper()}-0000",
                        authorisation_expiry=date.fromisoformat(expiry), upi_id=f"{sid}.demo@okdemo",
                        phone="9000000000", opening_hours="8:00 AM – 8:00 PM", is_open=True,
                        status="approved", lat=v[3]+0.01, lng=v[4]+0.01, rating=4.5,
                        subscription_status="inactive")
            session.add(shop)
    await session.flush()
    for si, (sid, *_rest) in enumerate(SHOPS):
        for pi, prod in enumerate(PRODUCTS):
            exists = (await session.execute(select(ShopStock).where(
                ShopStock.shop_id == sid, ShopStock.product_id == prod[0]))).scalars().first()
            if not exists:
                out = (si*7 + pi*3) % 5 == 0
                session.add(ShopStock(shop_id=sid, product_id=prod[0],
                                      qty=0 if out else 8 + ((si*11 + pi*5) % 40),
                                      price_paise=max(100, prod[5]*100 - ((si+pi) % 4)*1000),
                                      out_of_stock=out))
    for did, name, phone, vehicle, cap, online, vid in DRIVERS:
        u = await _user(session, f"u-{did}", phone, "driver", name, vid)
        await session.flush()
        if not await session.get(Driver, did):
            session.add(Driver(id=did, user_id=u.id, name=name, phone=phone, vehicle_type=vehicle,
                               capacity_kg=cap, is_online=online, status="approved", village_id=vid))
    if not (await session.execute(select(FeeRule).where(FeeRule.active == True))).scalars().first():  # noqa
        session.add(FeeRule(base_paise=10000, per_km_paise=2000, round_to_paise=1000, active=True))
    await session.commit()
    return {"villages": 5, "products": 12, "shops": 6, "drivers": 3, "farmers": 10}

async def main():
    await init_db()
    async with SessionLocal() as session:
        print("Seeded:", await seed(session))

if __name__ == "__main__":
    asyncio.run(main())
