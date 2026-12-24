import { cachedProduct, hydrateCatalogue, loadProducts, useCatalogue } from './catalogue';
import { ApiError, NetworkError } from './client';
import type { Product } from './types';

const p = (id: string) => ({ id, name: `P ${id}`, nameTe: '', category: 'fertiliser', unit: 'bag', mrpPaise: 100 } as unknown as Product);
const reset = () => useCatalogue.setState({ products: null, savedAt: null, servedFromCache: false });

describe('saved catalogue (#14)', () => {
  beforeEach(reset);

  it('keeps the live list and when it loaded', async () => {
    const list = await loadProducts(async () => [p('a')], () => 1000);
    expect(list.map((x) => x.id)).toEqual(['a']);
    expect(useCatalogue.getState()).toMatchObject({ savedAt: 1000, servedFromCache: false });
  });

  it('falls back to the saved list on network or server failure and says so', async () => {
    await loadProducts(async () => [p('a'), p('b')], () => 1000);
    for (const err of [new NetworkError(true), new ApiError(503, 'down'), new ApiError(429, 'slow')]) {
      useCatalogue.setState({ servedFromCache: false });
      const list = await loadProducts(async () => { throw err; });
      expect(list).toHaveLength(2);
      expect(useCatalogue.getState()).toMatchObject({ servedFromCache: true, savedAt: 1000 });
    }
    // A later live load clears the flag.
    await loadProducts(async () => [p('c')], () => 2000);
    expect(useCatalogue.getState()).toMatchObject({ servedFromCache: false, savedAt: 2000 });
  });

  it('still throws on client errors or with nothing saved', async () => {
    await expect(loadProducts(async () => { throw new NetworkError(false); })).rejects.toBeInstanceOf(NetworkError);
    await loadProducts(async () => [p('a')], () => 1);
    await expect(loadProducts(async () => { throw new ApiError(404, 'x'); })).rejects.toBeInstanceOf(ApiError);
  });

  it('finds one saved product for the product page', async () => {
    await loadProducts(async () => [p('a'), p('b')], () => 1);
    expect(cachedProduct('b')?.id).toBe('b');
    expect(cachedProduct('zz')).toBeUndefined();
  });

  it('hydrates a valid persisted copy but never over a newer live list', () => {
    hydrateCatalogue({ savedAt: 500, products: [{ id: 'x', name: 'X' }, { nope: true }] });
    expect(useCatalogue.getState().products?.map((x) => x.id)).toEqual(['x']);
    useCatalogue.setState({ savedAt: 900 });
    hydrateCatalogue({ savedAt: 600, products: [{ id: 'y', name: 'Y' }] });
    expect(useCatalogue.getState().products?.map((x) => x.id)).toEqual(['x']);
    reset();
    for (const bad of [null, {}, { savedAt: 'x', products: [] }, { savedAt: 1, products: 'no' }, { savedAt: 1, products: [] }]) {
      hydrateCatalogue(bad);
      expect(useCatalogue.getState().products).toBeNull();
    }
  });

  it('#750: saved/fallback copies never carry live best prices', async () => {
    const priced = {
      ...p('a'),
      bestOffer: { pricePaise: 9000, shopId: 's1', shopName: 'Shop', stockQty: 3 },
    } as Product;
    const live = await loadProducts(async () => [priced], () => 1000);
    expect(live[0]?.bestOffer?.pricePaise).toBe(9000); // live list keeps it
    const fallback = await loadProducts(async () => { throw new NetworkError(true); });
    expect(fallback[0]?.bestOffer).toBeNull(); // stale price must not pose as live
    reset();
    hydrateCatalogue({
      savedAt: 500,
      products: [{
        id: 'a', name: 'A', mrpPaise: 10000, bestPricePaise: 9000,
        bestPriceShopId: 's1', bestPriceShopName: 'Shop', bestPriceStockQty: 3,
      }],
    });
    expect(useCatalogue.getState().products?.[0]?.bestOffer).toBeNull();
  });
});
