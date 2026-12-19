import {
  ApiError, api, flushQueue, getToken, normaliseOrder, normaliseShop,
  queueAction, queuedCount, registerOnUnauthorized, setToken,
} from './client';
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

describe('onUnauthorized session-expiry hook (issue #25)', () => {
  const realFetch = globalThis.fetch;
  const unauthorized = () => new Response(
    JSON.stringify({ detail: 'Token expired' }), { status: 401 },
  );
  afterEach(() => {
    globalThis.fetch = realFetch;
    registerOnUnauthorized(null);
    setToken(null);
  });

  it('fires once and clears the token when a token-bearing request gets 401', async () => {
    const hook = jest.fn();
    registerOnUnauthorized(hook);
    setToken('expired-token-1');
    globalThis.fetch = jest.fn(async () => unauthorized()) as unknown as typeof fetch;
    await expect(api('/orders')).rejects.toEqual(expect.objectContaining({ status: 401 }));
    expect(hook).toHaveBeenCalledTimes(1);
    expect(getToken()).toBeNull();
    // A second 401 (now tokenless) must not fire again.
    await expect(api('/orders')).rejects.toEqual(expect.objectContaining({ status: 401 }));
    expect(hook).toHaveBeenCalledTimes(1);
  });

  it('does not fire for login/auth 401s (wrong password stays a form error)', async () => {
    const hook = jest.fn();
    registerOnUnauthorized(hook);
    setToken('some-token-2'); // even with a stale token attached
    globalThis.fetch = jest.fn(async () => unauthorized()) as unknown as typeof fetch;
    for (const path of ['/auth/login', '/auth/register', '/auth/google', '/auth/otp/verify']) {
      await expect(api(path, { method: 'POST', body: '{}' }))
        .rejects.toEqual(expect.objectContaining({ status: 401 }));
    }
    expect(hook).not.toHaveBeenCalled();
    expect(getToken()).toBe('some-token-2'); // untouched by auth failures
  });

  it('does not fire for tokenless 401s (guest hitting a private endpoint)', async () => {
    const hook = jest.fn();
    registerOnUnauthorized(hook);
    setToken(null);
    globalThis.fetch = jest.fn(async () => unauthorized()) as unknown as typeof fetch;
    await expect(api('/orders')).rejects.toEqual(expect.objectContaining({ status: 401 }));
    expect(hook).not.toHaveBeenCalled();
  });

  it('does not fire for non-401 errors, and a fresh token can fire again', async () => {
    const hook = jest.fn();
    registerOnUnauthorized(hook);
    setToken('token-3');
    globalThis.fetch = jest.fn(async () => new Response(
      JSON.stringify({ detail: 'Forbidden' }), { status: 403 },
    )) as unknown as typeof fetch;
    await expect(api('/orders')).rejects.toEqual(expect.objectContaining({ status: 403 }));
    expect(hook).not.toHaveBeenCalled();
    expect(getToken()).toBe('token-3');
    // After re-login with a new token, its expiry fires the hook again.
    globalThis.fetch = jest.fn(async () => unauthorized()) as unknown as typeof fetch;
    await expect(api('/orders')).rejects.toEqual(expect.objectContaining({ status: 401 }));
    expect(hook).toHaveBeenCalledTimes(1);
    setToken('token-4');
    await expect(api('/orders')).rejects.toEqual(expect.objectContaining({ status: 401 }));
    expect(hook).toHaveBeenCalledTimes(2);
  });

  it('flushQueue keeps queued actions on 401 and stops replaying until re-login', async () => {
    const hook = jest.fn();
    registerOnUnauthorized(hook);
    setToken('expired-token-6');
    const before = queuedCount();
    queueAction({ path: '/orders/demo-id/deliver', method: 'POST', body: { otp: '1234' } });
    queueAction({ path: '/orders/demo-id/fee-received', method: 'POST' });
    globalThis.fetch = jest.fn(async () => unauthorized()) as unknown as typeof fetch;
    await flushQueue();
    // Nothing dropped: both actions wait for the next sign-in.
    expect(queuedCount()).toBe(before + 2);
    expect(hook).toHaveBeenCalledTimes(1);
    // Clean up so later tests see the same queue depth.
    globalThis.fetch = jest.fn(async () => new Response(
      JSON.stringify({ detail: 'gone' }), { status: 404 },
    )) as unknown as typeof fetch;
    await flushQueue();
    expect(queuedCount()).toBe(before);
  });

  it('a stale in-flight 401 does not log out a session that already re-signed-in', async () => {
    const hook = jest.fn();
    registerOnUnauthorized(hook);
    setToken('old-token-5');
    globalThis.fetch = jest.fn(async () => {
      setToken('fresh-token-5'); // user signed in again while request flew
      return unauthorized();
    }) as unknown as typeof fetch;
    await expect(api('/orders')).rejects.toEqual(expect.objectContaining({ status: 401 }));
    expect(hook).not.toHaveBeenCalled();
    expect(getToken()).toBe('fresh-token-5');
  });
});
