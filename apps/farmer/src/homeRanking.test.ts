import type { Order, Product, ShopWithDistance } from '@rythulink/api';
import {
  buyAgainItems, mostBoughtProducts, popularProducts, reorderOffer, topShops,
  CURATED_POPULAR_IDS,
} from './homeRanking';

const product = (id: string, brand?: string): Product => ({
  id, name: id, nameTe: id, brand, category: 'complex', unit: 'bag',
  weightKg: 50, mrpPaise: null, subsidised: false, availabilityOnly: false,
  description: '',
});
const order = (patch: Partial<Order>): Order => ({
  id: Math.random().toString(36).slice(2), farmerName: 'F', farmerPhone: '',
  shopId: 's1', shopName: 'Shop One', villageId: '', villageName: '',
  fulfilment: 'pickup', state: 'delivered', items: [], itemTotalPaise: 0,
  deliveryFeePaise: 0, pickupCode: '', deliveryOtp: '',
  createdAt: '2026-12-01T00:00:00Z', ...patch,
});
const item = (productId: string, qty = 1, pricePaise = 100000) => ({
  productId, productName: productId, qty, pricePaise, weightKg: 50,
});
const shop = (id: string, distanceKm: number): ShopWithDistance => ({
  id, name: id, mandal: 'Suryapet', village: '', address: '', phone: '',
  lat: 0, lng: 0, precision: 'exact', hours: '', distanceKm,
});

describe('buyAgainItems', () => {
  const products = [product('dap'), product('npk'), product('mop')];
  it('dedupes by product, frequency then recency, latest shop wins', () => {
    const orders = [
      order({ createdAt: '2026-12-10T00:00:00Z', shopId: 's2', shopName: 'Shop Two', items: [item('dap', 2)] }),
      order({ createdAt: '2026-12-01T00:00:00Z', items: [item('dap'), item('npk')] }),
      order({ createdAt: '2026-11-20T00:00:00Z', items: [item('mop')] }),
    ];
    const result = buyAgainItems(orders, products);
    expect(result.map((r) => r.product.id)).toEqual(['dap', 'npk', 'mop']);
    expect(result[0]).toMatchObject({ timesBought: 2, shopId: 's2', lastQty: 2 });
  });
  it('ignores unpaid/cancelled orders and products gone from catalogue', () => {
    const orders = [
      order({ state: 'cancelled', items: [item('dap')] }),
      order({ state: 'awaiting_payment', items: [item('npk')] }),
      order({ state: 'paid', items: [item('gone'), item('mop')] }),
    ];
    expect(buyAgainItems(orders, products).map((r) => r.product.id)).toEqual(['mop']);
  });
  it('empty for guest/no history', () => {
    expect(buyAgainItems([], products)).toEqual([]);
    expect(mostBoughtProducts([], products)).toEqual([]);
  });
});

describe('topShops', () => {
  const shops = [shop('near', 1), shop('mid', 3), shop('far', 9), shop('trusted', 7)];
  it('purchased shops first (recent first), then nearest, capped at 10', () => {
    const orders = [
      order({ shopId: 'trusted', createdAt: '2026-12-10T00:00:00Z', items: [item('dap')] }),
      order({ shopId: 'far', createdAt: '2026-12-01T00:00:00Z', items: [item('dap')] }),
    ];
    const result = topShops(shops, orders);
    expect(result.map((r) => r.shop.id)).toEqual(['trusted', 'far', 'near', 'mid']);
    expect(result[0]!.boughtHere).toBe(true);
    expect(result[2]!.boughtHere).toBe(false);
  });
  it('guest gets pure nearest order', () => {
    expect(topShops(shops, []).map((r) => r.shop.id))
      .toEqual(['near', 'mid', 'far', 'trusted']);
  });
  it('purchased shop missing from directory is skipped, limit honoured', () => {
    const orders = [order({ shopId: 'unknown', items: [item('dap')] })];
    expect(topShops(shops, orders, 2).map((r) => r.shop.id)).toEqual(['near', 'mid']);
  });
  // #744 (slice of #723): most directory shops are unclaimed, so pure
  // nearest can fill the top-10 with shops he cannot order from while an
  // approved shop sits below the cut.
  it('orderable shops surface ahead of nearer non-orderable shops', () => {
    const many = [
      ...Array.from({ length: 10 }, (_, i) => shop(`unclaimed-${i}`, i + 1)),
      shop('approved-far', 25),
    ];
    const result = topShops(many, [], 10, new Set(['approved-far']));
    expect(result.map((r) => r.shop.id)).toEqual([
      'approved-far',
      ...Array.from({ length: 9 }, (_, i) => `unclaimed-${i}`),
    ]);
    expect(result[0]!.orderable).toBe(true);
    expect(result[1]!.orderable).toBe(false);
  });
  it('bought-here orderable leads; bought non-orderable yields to orderable', () => {
    const orders = [
      order({ shopId: 'near', createdAt: '2026-12-10T00:00:00Z', items: [item('dap')] }),
      order({ shopId: 'trusted', createdAt: '2026-12-01T00:00:00Z', items: [item('dap')] }),
    ];
    // 'near' was bought from but is no longer approved; 'trusted' is both.
    const result = topShops(shops, orders, 10, new Set(['trusted', 'far']));
    expect(result.map((r) => r.shop.id)).toEqual(['trusted', 'far', 'near', 'mid']);
  });
  it('unknown status (no live directory) keeps bought-then-nearest order', () => {
    const orders = [
      order({ shopId: 'trusted', createdAt: '2026-12-10T00:00:00Z', items: [item('dap')] }),
    ];
    expect(topShops(shops, orders, 10, undefined).map((r) => r.shop.id))
      .toEqual(['trusted', 'near', 'mid', 'far']);
    expect(topShops(shops, orders, 10, new Set()).map((r) => r.shop.id))
      .toEqual(['trusted', 'near', 'mid', 'far']);
  });
});

describe('popularProducts', () => {
  it('curated staples first in curated order', () => {
    const products = [...CURATED_POPULAR_IDS].reverse().map((id) => product(id, 'Brand'));
    expect(popularProducts(products).map((p) => p.id)).toEqual([...CURATED_POPULAR_IDS]);
  });
  it('fills with branded products when curated ids are missing', () => {
    const products = [product('x1', 'A'), product('generic'), product('x2', 'B')];
    expect(popularProducts(products, 2).map((p) => p.id)).toEqual(['x1', 'x2']);
  });
});

describe('reorderOffer (#412)', () => {
  const offer = (id: string, isOpen: boolean, qty = 10, pricePaise = 10000, outOfStock = false) => ({
    shop: { id, isOpen },
    stock: { outOfStock, qty, pricePaise },
  });
  it('never reorders from the last shop when it is closed', () => {
    const closed = offer('last', false);
    const open = offer('other', true);
    expect(reorderOffer([closed, open], 'last')?.shop.id).toBe('other');
  });
  it('returns none when every offer is closed, out of stock or unpriced', () => {
    expect(reorderOffer([offer('a', false)], 'a')).toBeUndefined();
    expect(reorderOffer([offer('a', true, 0)], 'a')).toBeUndefined();
    expect(reorderOffer([offer('a', true, 5, 100, true)], 'a')).toBeUndefined();
    expect(reorderOffer([offer('a', true, 5, 0)], 'a')).toBeUndefined();
  });
  it('keeps last-shop preference when it is open and stocked', () => {
    const other = offer('other', true);
    const last = offer('last', true);
    expect(reorderOffer([other, last], 'last')?.shop.id).toBe('last');
    expect(reorderOffer([other], 'gone')?.shop.id).toBe('other');
  });
});
