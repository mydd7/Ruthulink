"""Seeds. Default (live): REAL data only — 272 Suryapet shops as
unclaimed/pending listings, 23 mandals + 373 villages, generic fertiliser
catalogue (MRP null = to be confirmed). Demo seed (fake farmers/shops/
drivers/orders data) only with SEED_DEMO=1, never in production.
Run: python -m app.seed"""
import asyncio, json, os, re
from datetime import date
from pathlib import Path
from .config import settings
from sqlalchemy import select, update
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
                        status="approved", lat=v[3]+0.01, lng=v[4]+0.01, rating=0,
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


# ---- Real seed (live) ----
# Catalogue source of truth: data/products.json (generic grades + branded
# Telangana shelf products; MRP only
# where statutory/verifiable — urea + DAP; see data/README-products.md).
def _load_products(data: Path):
    doc = json.loads((data / "products.json").read_text())
    return doc["products"]

def _data_dir() -> Path:
    candidates = [settings.seed_data_dir, os.getenv("SEED_DATA_DIR", ""),
                  str(Path(__file__).resolve().parents[2] / "data"), "/app/data", "data"]
    for c in candidates:
        if c and (Path(c) / "suryapet-fertiliser-shops.json").exists():
            return Path(c)
    raise FileNotFoundError("Seed data not found; set SEED_DATA_DIR to the repo data/ folder")

def _slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "x"

# Source-directory mandal spelling variants -> official mandal name.
# Keep in sync with MANDAL_NORM in scripts/generate-suryapet-data.py, which
# normalizes the bundled app data; the backend seed must match or mandal
# filtering/grouping misses shops (e.g. rl-196 "Suryape", issue #349).
MANDAL_NORM = {
    "Garide Pally": "Garidepally", "Garidepalli": "Garidepally",
    "Mella Chervu": "Mellachervu", "Mattam Pally": "Mattampally",
    "Mattampalli": "Mattampally",
    "Jaji Reddi Gudem Arvapally": "Jajireddygudem",
    "Jajireddigudem": "Jajireddygudem",
    "Chinthalapalem Mallareddygudem": "Chinthalapalem",
    "Chinthala palem": "Chinthalapalem",
    "Atmakur S": "Atmakur (S)", "Atmakur_S": "Atmakur (S)",
    "Munagal": "Munagala", "Suryape": "Suryapet",
    "Chivvemla": "Chivemla", "Nuthankal": "Nuthanakal",
    "Noothankal": "Nuthanakal", "Thungathurthi": "Thungaturthy",
    "Thungathurthy": "Thungaturthy", "Tirumalagiri": "Thirumalagiri",
    "Huzur nagar": "Huzurnagar",
}

def norm_mandal(name):
    return MANDAL_NORM.get((name or "").strip(), (name or "").strip())

async def seed_real(session):
    data = _data_dir()
    villages_doc = json.loads((data / "suryapet-villages.json").read_text())
    shops_doc = json.loads((data / "suryapet-fertiliser-shops.json").read_text())
    # Bulk-load existing ids: per-row session.get() meant ~660 sequential
    # queries to Neon on every container start, which can outlive the
    # Cloudflare container startup window and get the seed killed mid-run
    # (observed 2026-12-19: migration applied, seed rolled back, 500s).
    existing_villages = set((await session.execute(select(Village.id))).scalars())
    existing_products = {p.id: p for p in (await session.execute(select(Product))).scalars()}
    existing_shops = set((await session.execute(select(Shop.id))).scalars())
    village_ids = {}
    n_villages = 0
    for mandal in villages_doc["mandals"]:
        centre = mandal.get("centre") or {}
        for name in mandal["villages"]:
            vid = f"v-{_slug(mandal['name'])}-{_slug(name)}"[:64]
            village_ids[(mandal["name"].lower(), name.lower())] = vid
            if vid not in existing_villages:
                session.add(Village(id=vid, name=name, name_te="", mandal=mandal["name"],
                                    lat=centre.get("lat", 0), lng=centre.get("lng", 0)))
                n_villages += 1
    products = _load_products(data)
    for row in products:  # idempotent upsert by id
        prod = existing_products.get(row["id"])
        if not prod:
            prod = Product(id=row["id"]); session.add(prod)
        prod.name = row["name"]; prod.name_te = row["name_te"]
        prod.brand = row.get("brand", ""); prod.manufacturer = row.get("manufacturer", "")
        prod.grade = row.get("grade", "")
        prod.category = row["category"]; prod.unit = row["unit"]
        prod.weight_kg = row["weight_kg"]
        # Never overwrite an MRP set by admin; seed only fills a missing one.
        if prod.mrp_paise is None:
            prod.mrp_paise = row["mrp_paise"]
        prod.subsidised = row["subsidised"]
        prod.availability_only = row["availability_only"]
        prod.description = row["description"]
    await session.flush()
    # Heal existing seed shops stored under a variant mandal spelling
    # (spelling only, same mandal; no other field touched). One bulk
    # UPDATE per variant present, so steady-state re-seeds stay cheap.
    for variant, official in MANDAL_NORM.items():
        await session.execute(
            update(Shop).where(Shop.id.like("rl-%"), Shop.mandal == variant)
            .values(mandal=official))
    n_shops = 0
    for i, row in enumerate(shops_doc, 1):
        sid = f"rl-{i:03d}"
        if sid in existing_shops:
            continue
        village = (row.get("village_or_town") or "").strip()
        mandal = norm_mandal(row["mandal"])
        vid = village_ids.get((mandal.lower(), village.lower())) if village else None
        try:
            lat, lng = float(row.get("latitude") or 0), float(row.get("longitude") or 0)
        except ValueError:
            lat, lng = 0.0, 0.0
        session.add(Shop(
            id=sid, owner_id=None, name=row["name"].title(), village_id=vid,
            mandal=mandal, address=row.get("address", ""),
            authorisation_no=row.get("licence", "") or "", authorisation_expiry=None,
            upi_id="", phone=row.get("phone", "") or "",
            opening_hours=row.get("hours", "") or "", is_open=False,
            status="pending", lat=lat, lng=lng, rating=0,
            location_precision=row.get("location_precision", "mandal"),
            claimed=False, source=row.get("source", ""), subscription_status="inactive"))
        n_shops += 1
    if not (await session.execute(select(FeeRule).where(FeeRule.active == True))).scalars().first():  # noqa
        session.add(FeeRule(base_paise=10000, per_km_paise=2000, round_to_paise=1000, active=True))
    await session.commit()
    return {"mandals": len(villages_doc["mandals"]), "villages_added": n_villages,
            "products": len(products), "shops_added": n_shops, "shops_total": len(shops_doc)}

async def main():
    await init_db()
    async with SessionLocal() as session:
        if settings.seed_demo:
            if not settings.is_dev:
                raise SystemExit("SEED_DEMO=1 refused in production")
            print("Seeded DEMO:", await seed(session))
        else:
            print("Seeded REAL:", await seed_real(session))

if __name__ == "__main__":
    asyncio.run(main())
