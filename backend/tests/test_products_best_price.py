# #750 (slice of #723): live product cards hid the best shop price because
# GET /products carried no offer data and ProductGrid.bestOffer is demo-only.
# The list now carries the cheapest in-stock offer from orderable shops only;
# unknown stays null, urea stays availability-only, price never above MRP.
from datetime import date, timedelta

import pytest

from app.models import Product, Shop, ShopStock, User
from app.services import ist_today

pytestmark = pytest.mark.asyncio


async def _setup(ctx):
    """One product stocked by many shops, only some of them orderable."""
    async with ctx["maker"]() as s:
        s.add(Product(id="bp-dap", name="BP DAP 50kg", name_te="BP DAP",
                      mrp_paise=135000))
        s.add(Product(id="bp-urea", name="BP Urea 45kg", name_te="BP Urea",
                      mrp_paise=26650, availability_only=True, subsidised=True))
        s.add(Product(id="bp-none", name="BP None 50kg", name_te="BP None"))
        valid = ist_today() + timedelta(days=365)
        expired = ist_today() - timedelta(days=1)

        def shop(sid, price, *, owner=True, status="approved", expiry=valid,
                 is_open=True, qty=5, out=False, product="bp-dap"):
            if owner:
                s.add(User(id=f"u-{sid}", phone=f"900001{sid[-4:]}", role="shop",
                           name=sid))
            s.add(Shop(id=sid, name=f"Shop {sid}",
                       owner_id=f"u-{sid}" if owner else None,
                       authorisation_expiry=expiry, is_open=is_open,
                       status=status, claimed=owner))
            s.add(ShopStock(shop_id=sid, product_id=product, qty=qty,
                            price_paise=price, out_of_stock=out))

        shop("bp-cheap-closed", 90000, is_open=False)          # closed
        shop("bp-cheap-unclaimed", 91000, owner=False)         # no owner
        shop("bp-cheap-expired", 92000, expiry=expired)        # licence expired
        shop("bp-cheap-pending", 93000, status="pending")      # not approved
        shop("bp-cheap-oos", 94000, out=True)                  # out of stock
        shop("bp-cheap-zeroqty", 95000, qty=0)                 # no stock
        shop("bp-cheap-zeroprice", 0)                          # unpriced
        shop("bp-best", 120000, qty=7)                         # cheapest orderable
        shop("bp-dearer", 130000)                              # orderable, dearer
        shop("bp-above-mrp", 140000)                           # above MRP: never shown
        shop("bp-urea-shop", 26000, product="bp-urea")         # urea: never priced
        await s.commit()


async def _products(ctx):
    r = await ctx["client"].get("/api/v1/products?limit=500")
    assert r.status_code == 200, r.text
    return {p["id"]: p for p in r.json()}


async def test_products_carry_cheapest_orderable_offer(ctx):
    await _setup(ctx)
    p = (await _products(ctx))["bp-dap"]
    assert p["best_price_paise"] == 120000
    assert p["bestPricePaise"] == 120000
    assert p["best_price_shop_id"] == "bp-best"
    assert p["best_price_shop_name"] == "Shop bp-best"
    assert p["best_price_stock_qty"] == 7


async def test_no_orderable_offer_stays_null_never_invented(ctx):
    await _setup(ctx)
    rows = await _products(ctx)
    for pid in ("bp-none", "bp-urea"):
        assert rows[pid]["best_price_paise"] is None, pid
        assert rows[pid]["best_price_shop_id"] is None, pid


async def test_above_mrp_only_offer_is_not_shown(ctx):
    async with ctx["maker"]() as s:
        s.add(Product(id="bp-mrp", name="BP MRP 50kg", mrp_paise=100000))
        s.add(User(id="u-bp-mrp", phone="9000019999", role="shop", name="x"))
        s.add(Shop(id="bp-mrp-shop", name="MRP Shop", owner_id="u-bp-mrp",
                   authorisation_expiry=date(2099, 1, 1), is_open=True,
                   status="approved", claimed=True))
        s.add(ShopStock(shop_id="bp-mrp-shop", product_id="bp-mrp", qty=3,
                        price_paise=100001))
        await s.commit()
    assert (await _products(ctx))["bp-mrp"]["best_price_paise"] is None
