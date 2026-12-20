"""Whitespace-only required names must not create blank listings (#213).

min_length=1 lets "   " through; shop register then stored name.strip()=""
and the one-shop rule locked the owner in. Driver register's whitespace
name is truthy, so it overrode the account name with blanks.
"""
import pytest
from pydantic import ValidationError

from app.schemas import DriverRegister, ProductIn, ProductPatch, ShopRegister, VillageIn, VillagePatch


def test_blank_names_rejected_at_schema():
    for make in (
        lambda: ShopRegister(name="   "),
        lambda: ProductIn(name=" \t "),
        lambda: ProductPatch(name="   "),
        lambda: VillageIn(name="   "),
        lambda: VillagePatch(name="  "),
        lambda: ProductPatch(name=None),  # explicit null must not blank it either
    ):
        with pytest.raises(ValidationError):
            make()


def test_names_stored_stripped():
    assert ShopRegister(name="  Sri Sai Traders  ").name == "Sri Sai Traders"
    assert ProductIn(name="  Urea  ", weight_kg=45).name == "Urea"
    assert VillageIn(name="  Kodad  ", lat=16.99, lng=79.97).name == "Kodad"
    # Driver name is optional: whitespace becomes empty so the route falls
    # back to the account name instead of showing blanks to the farmer.
    assert DriverRegister(name="   ", capacity_kg=500).name == ""
    assert DriverRegister(name="  Raju  ", capacity_kg=500).name == "Raju"
    assert ProductPatch().name is None  # omitted patch field untouched
    assert VillagePatch().name is None


@pytest.mark.asyncio
async def test_blank_shop_and_product_names_rejected_via_api(ctx, shop, admin):
    c = ctx["client"]
    r = await c.post("/api/v1/shops/register", headers=shop, json={"name": "   "})
    assert r.status_code == 422, r.text
    r = await c.post("/api/v1/admin/products", headers=admin, json={"name": "   "})
    assert r.status_code == 422, r.text
    r = await c.post("/api/v1/admin/villages", headers=admin, json={"name": "   "})
    assert r.status_code == 422, r.text
