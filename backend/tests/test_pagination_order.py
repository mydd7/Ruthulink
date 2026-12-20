"""#175: paginated lists order deterministically in SQL, before limit.

The products endpoint used to limit in SQL and sort branded-first in
Python afterwards, so once the catalogue outgrew the page size page 1
could silently omit branded products.
"""
import pytest

from app.models import Product


@pytest.mark.asyncio
async def test_products_first_page_is_branded_first(ctx):
    async with ctx["maker"]() as s:
        s.add(Product(id="p-branded", name="Zzz Branded DAP", brand="Gromor",
                      category="fertiliser", unit="bag", weight_kg=50))
        await s.commit()
    c = ctx["client"]
    page1 = (await c.get("/api/v1/products?limit=1")).json()
    assert [p["id"] for p in page1] == ["p-branded"]
    # Pages are stable and non-overlapping, covering the whole catalogue.
    seen = []
    for offset in range(0, 13, 5):
        page = (await c.get(f"/api/v1/products?limit=5&offset={offset}")).json()
        seen += [p["id"] for p in page]
    assert len(seen) == len(set(seen)) == 13
    assert seen[0] == "p-branded"


@pytest.mark.asyncio
async def test_villages_pages_stable_and_ordered(ctx):
    c = ctx["client"]
    all_rows = (await c.get("/api/v1/villages?limit=500")).json()
    keys = [(v["mandal"], v["name"], v["id"]) for v in all_rows]
    assert keys == sorted(keys)
    paged = []
    for offset in range(0, len(all_rows), 2):
        paged += (await c.get(f"/api/v1/villages?limit=2&offset={offset}")).json()
    assert [v["id"] for v in paged] == [v["id"] for v in all_rows]


@pytest.mark.asyncio
async def test_admin_shops_drivers_pages_stable(ctx, admin):
    c = ctx["client"]
    for path in ("/api/v1/admin/shops", "/api/v1/admin/drivers",
                 "/api/v1/admin/products", "/api/v1/admin/villages"):
        rows = (await c.get(path, headers=admin)).json()
        names = [r["name"] for r in rows]
        if "products" in path:
            # Branded first, then category/name — demo seed has no brands,
            # so category groups must be non-decreasing.
            cats = [r["category"] for r in rows]
            assert cats == sorted(cats), path
        elif "villages" in path:
            keys = [(r["mandal"], r["name"]) for r in rows]
            assert keys == sorted(keys), path
        else:
            assert names == sorted(names), path
    # Admin shops paging does not repeat or skip rows.
    paged = []
    for offset in range(0, 6, 2):
        paged += (await c.get(f"/api/v1/admin/shops?limit=2&offset={offset}",
                              headers=admin)).json()
    assert len({s["id"] for s in paged}) == len(paged) == 6
