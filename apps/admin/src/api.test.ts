import { describe, expect, it, vi, afterEach } from 'vitest';
import { API_URL, feeRuleBody, fetchLiveData, loginAdmin, mapDispute, mapFeeRule, setAdminToken } from './api';

afterEach(() => { vi.unstubAllGlobals(); setAdminToken(null); });

describe('admin API defaults', () => {
  it('defaults to the live backend, not localhost', () => {
    expect(API_URL).toBe('https://rythulink-api.onrender.com/api/v1');
  });
  it('fee rule body uses backend field names', () => {
    expect(feeRuleBody({ baseFeePaise: 10000, perKmPaise: 2000, roundingPaise: 1000 }))
      .toEqual({ base_paise: 10000, per_km_paise: 2000, round_to_paise: 1000, active: true });
    expect(mapFeeRule({ id: 'r1', base_paise: 10000, per_km_paise: 2000, round_to_paise: 1000, active: true }).rules)
      .toEqual({ baseFeePaise: 10000, perKmPaise: 2000, roundingPaise: 1000 });
  });
  it('maps live dispute rows (no farmer/shop names)', () => {
    const d = mapDispute({ id: 'd1', order_id: 'o1', reason: 'torn bag', status: 'open', created_at: '2026-12-17T09:00:00Z' });
    expect(d).toMatchObject({ id: 'd1', orderId: 'o1', status: 'open', farmerName: '' });
  });
});

describe('loginAdmin', () => {
  it('posts phone+password with role admin and stores the token', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      access_token: 'tok', token_type: 'bearer',
      user: { id: 'u1', phone: '9876543210', name: 'Admin', role: 'admin' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await loginAdmin('98765 43210', 'secret1');
    expect(res.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_URL}/auth/login`);
    expect(JSON.parse(String(init.body))).toEqual({ phone: '9876543210', password: 'secret1', role: 'admin' });
  });

  it('surfaces 403 (not an admin phone) instead of falling back', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ detail: 'Phone is not an admin' }), { status: 403 },
    )));
    const res = await loginAdmin('9876543210', 'secret1');
    expect(res).toMatchObject({ ok: false, status: 403 });
  });

  it('reports unreachable as status 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down'); }));
    const res = await loginAdmin('9876543210', 'secret1');
    expect(res).toMatchObject({ ok: false, status: 0 });
  });
});

describe('fetchLiveData (demo mode, public endpoints only)', () => {
  it('loads directory/products/villages and reports failures per section', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/shops/directory')) {
        return new Response(JSON.stringify([{
          id: 's1', name: 'Pending Shop', status: 'pending', claimed: false,
          authorisationExpiry: null, mandal: 'Kodad', lat: 1, lng: 2,
        }]), { status: 200 });
      }
      if (url.includes('/products')) return new Response(JSON.stringify([]), { status: 200 });
      return new Response(JSON.stringify({ detail: 'boom' }), { status: 500 });
    }));
    const data = await fetchLiveData(false);
    expect(data.shops).toHaveLength(1);
    expect(data.shops?.[0]).toMatchObject({ status: 'pending', claimed: false });
    expect(data.shops?.[0]?.authorisationExpiry).toBeFalsy();
    expect(data.products).toEqual([]);
    expect(data.villages).toBeUndefined();
    expect(data.failures.join(' ')).toMatch(/villages/);
    // No admin-only endpoints without a token.
    expect(data.orders).toBeUndefined();
  });
});
