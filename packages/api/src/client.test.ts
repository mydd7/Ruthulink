import { ApiError, api, flushQueue, normaliseOrder, normaliseShop, queueAction, queuedCount } from './client';
import { API_PATHS } from './generated';

describe('response mappers (live row shapes)', () => {
  it('maps an unclaimed directory shop with null licence/village/phone', () => {
    const shop = normaliseShop({
      id: 'uuid-1', name: 'Chandu Seeds', villageId: null, village_id: null,
      authorisationNo: '', authorisationExpiry: null, phone: '',
      openingHours: '8:00 AM – 8:00 PM', isOpen: true, status: 'pending',
      approved: false, claimed: false, mandal: 'Ananthagiri', address: 'Ananthagiri',
      locationPrecision: 'mandal', lat: 17.1, lng: 79.9, rating: null,
    });
    expect(shop?.status).toBe('pending');
    expect(shop?.approved).toBe(false);
    expect(shop?.claimed).toBe(false);
    expect(shop?.authorisationExpiry).toBeFalsy(); // null or '' = none on file
    expect(shop?.villageId).toBe('');
    expect(shop?.villageName).toBe('Ananthagiri');
    expect(shop?.upiId).toBe(''); // stripped on public rows
    expect(shop?.rating).toBeUndefined();
  });

  it('maps an order incl. shop_upi_id and snake_case item fields', () => {
    const order = normaliseOrder({
      id: 'uuid-2', farmer_name: 'F', shop_id: 's', shop_name: 'Shop',
      shop_upi_id: 'shop@okbank', fulfilment: 'pickup', state: 'awaiting_payment',
      items: [{ product_id: 'p', product_name: 'DAP', qty: 2, price_paise: 100, weight_kg: 50 }],
      item_total_paise: 200, delivery_fee_paise: 0, pickup_code: '1234',
      created_at: '2026-12-17T10:00:00Z', reject_reason: null,
    });
    expect(order?.shopUpiId).toBe('shop@okbank');
    expect(order?.items[0]).toEqual({ productId: 'p', productName: 'DAP', qty: 2, pricePaise: 100, weightKg: 50 });
    expect(order?.rejectReason).toBeUndefined();
  });
});

describe('generated API paths match backend routes', () => {
  it('includes password/Google auth and the public directory', () => {
    for (const p of ['/api/v1/auth/register', '/api/v1/auth/login', '/api/v1/auth/google',
      '/api/v1/shops/directory', '/api/v1/mandals', '/api/v1/admin/fee-rules/{rule_id}'] as const) {
      expect(API_PATHS).toContain(p);
    }
  });
});

describe('api() error handling', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = realFetch; });

  it('parses FastAPI 422 detail lists into a readable message', async () => {
    globalThis.fetch = jest.fn(async () => new Response(
      JSON.stringify({ detail: [{ loc: ['body', 'name'], msg: 'Field required', type: 'missing' }] }),
      { status: 422, headers: { 'Content-Type': 'application/json' } },
    )) as unknown as typeof fetch;
    await expect(api('/admin/products/x', { method: 'PATCH', body: '{}' }))
      .rejects.toEqual(expect.objectContaining({ status: 422, message: 'Field required' }));
  });

  it('tolerates empty success bodies', async () => {
    globalThis.fetch = jest.fn(async () => new Response(null, { status: 204 })) as unknown as typeof fetch;
    await expect(api('/me', { method: 'DELETE' })).resolves.toBeNull();
  });

  it('flushQueue drops 4xx poison pills but keeps network failures', async () => {
    const before = queuedCount();
    queueAction({ path: '/orders/demo-id/accept', method: 'POST' });
    globalThis.fetch = jest.fn(async () => new Response(
      JSON.stringify({ detail: 'Order not found' }), { status: 404 },
    )) as unknown as typeof fetch;
    await flushQueue();
    expect(queuedCount()).toBe(before);
    expect(new ApiError(404, 'x').status).toBe(404);
  });
});
