import {
  NetworkError, api, normaliseOrder, normaliseProduct, normaliseShop,
} from './client';
import {
  canTransition, isValidIndianPhone, normaliseIndianPhone, priceWithinMrp,
  shopVisible,
} from './rules';
import { rupees } from './types';

describe('live-shape normalisers', () => {
  it('null MRP stays null (never ₹0), missing nameTe falls back', () => {
    const p = normaliseProduct({
      id: 'dap-50', name: 'DAP 50kg', nameTe: null, category: null,
      weightKg: '50', mrpPaise: null, subsidised: true,
    });
    expect(p?.mrpPaise).toBeNull();
    expect(p?.nameTe).toBe('DAP 50kg');
    expect(p?.category).toBe('fertiliser');
    expect(p?.weightKg).toBe(50);
    expect(normaliseProduct(null)).toBeNull();
    expect(normaliseProduct({ name: 'No id' })).toBeNull();
  });

  it('#750: best live offer survives only when complete and sane', () => {
    const good = normaliseProduct({
      id: 'dap', name: 'DAP 50kg', mrpPaise: 135000,
      best_price_paise: 120000, best_price_shop_id: 's1',
      best_price_shop_name: 'Shop One', best_price_stock_qty: 7,
    });
    expect(good?.bestOffer).toEqual({
      pricePaise: 120000, shopId: 's1', shopName: 'Shop One', stockQty: 7,
    });
    const bad: Record<string, unknown>[] = [
      { bestPricePaise: null, bestPriceShopId: null },
      { bestPricePaise: 135001, bestPriceShopId: 's1', bestPriceStockQty: 1 }, // above MRP
      { bestPricePaise: 0, bestPriceShopId: 's1', bestPriceStockQty: 1 },
      { bestPricePaise: 120000, bestPriceShopId: '', bestPriceStockQty: 1 },
      { bestPricePaise: 120000, bestPriceShopId: 's1', bestPriceStockQty: 0 },
    ];
    for (const extra of bad) {
      expect(normaliseProduct({ id: 'dap', name: 'DAP', mrpPaise: 135000, ...extra })
        ?.bestOffer).toBeNull();
    }
    // Urea never carries a card price, even if a payload claims one.
    expect(normaliseProduct({
      id: 'urea', name: 'Urea', mrpPaise: 26650, availabilityOnly: true,
      bestPricePaise: 26000, bestPriceShopId: 's1', bestPriceStockQty: 9,
    })?.bestOffer).toBeNull();
  });

  it('pending shop with null licence/phone/rating does not crash', () => {
    const shop = normaliseShop({
      id: 'rl-001', name: 'Real Shop', authorisationExpiry: null,
      phone: null, openingHours: null, rating: null, status: 'pending',
      approved: false, lat: '17.1', lng: 79.9,
    });
    expect(shop?.approved).toBe(false);
    expect(shop?.phone).toBe('');
    expect(shop?.rating).toBeUndefined();
    expect(shopVisible(shop?.authorisationExpiry, shop?.approved ?? false)).toBe(false);
  });

  it('order with null phone/items/unknown state is safe', () => {
    const o = normaliseOrder({
      id: 'o-1', farmer_phone: null, driver_name: null, items: null,
      state: 'some_future_state', item_total_paise: null,
    });
    expect(o?.farmerPhone).toBe('');
    expect(o?.items).toEqual([]);
    expect(o?.state).toBe('requested');
    expect(o?.itemTotalPaise).toBe(0);
  });
});

describe('rules hardening', () => {
  it('null-MRP products accept any positive price, reject zero', () => {
    const p = normaliseProduct({ id: 'x', name: 'X', mrpPaise: null })!;
    expect(priceWithinMrp(10000, p)).toBe(true);
    expect(priceWithinMrp(0, p)).toBe(false);
  });
  it('unknown order state does not crash canTransition', () => {
    expect(canTransition('bogus' as never, 'paid')).toBe(false);
  });
  it('phone normalisation strips +91 / 0 prefixes', () => {
    expect(normaliseIndianPhone('+91 98765 43210')).toBe('9876543210');
    expect(normaliseIndianPhone('09876543210')).toBe('9876543210');
    expect(isValidIndianPhone('+919876543210')).toBe(true);
    expect(isValidIndianPhone('1234567890')).toBe(false);
  });
  it('rupees tolerates null/NaN', () => {
    expect(rupees(null)).toBe('0');
    expect(rupees(Number.NaN)).toBe('0');
  });
  it('rupees keeps paise so a price never displays above its MRP (#716)', () => {
    // Urea's verified MRP is ₹266.50 — rounding showed farmer "MRP ₹267".
    expect(rupees(26650)).toBe('266.50');
    expect(rupees(123456)).toBe('1,234.56');
    expect(rupees(5)).toBe('0.05');
    expect(rupees(-26650)).toBe('-266.50');
    // Whole rupees stay short, Indian grouping kept.
    expect(rupees(135000)).toBe('1,350');
    expect(rupees(0)).toBe('0');
  });
});

describe('api timeout', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = realFetch; });

  it('aborts a hung request as a NetworkError instead of spinning forever', async () => {
    globalThis.fetch = jest.fn((_url: unknown, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    })) as unknown as typeof fetch;
    await expect(api('/products', { timeoutMs: 20 }))
      .rejects.toBeInstanceOf(NetworkError);
  });

  it('network failure is a NetworkError, not an ApiError', async () => {
    globalThis.fetch = jest.fn(async () => { throw new TypeError('offline'); }) as unknown as typeof fetch;
    await expect(api('/products')).rejects.toBeInstanceOf(NetworkError);
  });
});
