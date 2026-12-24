import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  ADMIN_AUDIT_PAGE, API_URL, adminAuditPath, adminGet, feeRuleBody, adminOrdersPath, fetchLiveData, fetchOlderAdminOrders, fileLink, mergeAdminOrders, getAdminToken, issueDeliveryCode, issuePasswordReset, issueResetError, loginAdmin,
  licenceState, mapAdminOverview, mapDeliveryStats, mapDemandReport, mapDispute, disputeOutcomes, mapFeeRule, mapLiveTrips, mapOutboxEvents, mapOutboxStats, mergeAdminAudit, minutesText, registerAdmin, resetAdminPassword, setAdminToken,
} from './api';
import { normaliseDriver } from '@rythulink/api';

afterEach(() => { vi.unstubAllGlobals(); setAdminToken(null); });

describe('admin API defaults', () => {
  it('defaults to the live backend, not localhost', () => {
    expect(API_URL).toBe('https://ruthulink.17211a04a5.workers.dev/api/v1');
  });
  it('fee rule body uses backend field names', () => {
    expect(feeRuleBody({ baseFeePaise: 10000, perKmPaise: 2000, roundingPaise: 1000, lightBaseFeePaise: null, lightMaxKg: 40 }))
      .toEqual({ base_paise: 10000, per_km_paise: 2000, round_to_paise: 1000, light_base_paise: null, light_max_kg: 40, active: true });
    expect(mapFeeRule({ id: 'r1', base_paise: 10000, per_km_paise: 2000, round_to_paise: 1000, active: true }).rules)
      .toEqual({ baseFeePaise: 10000, perKmPaise: 2000, roundingPaise: 1000, lightBaseFeePaise: null, lightMaxKg: 40 });
    expect(mapFeeRule({ id: 'r1', base_paise: 10000, per_km_paise: 2000, round_to_paise: 1000, light_base_paise: 5000, light_max_kg: 25, active: true }).rules)
      .toMatchObject({ lightBaseFeePaise: 5000, lightMaxKg: 25 });
  });
  it('maps live dispute rows (no farmer/shop names)', () => {
    const d = mapDispute({ id: 'd1', order_id: 'o1', reason: 'torn bag', status: 'open', created_at: '2026-12-17T09:00:00Z' });
    expect(d).toMatchObject({ id: 'd1', orderId: 'o1', status: 'open', farmerName: '' });
  });
});

describe('complaint outcomes (#710)', () => {
  it('knows where the order was when the farmer complained', () => {
    expect(mapDispute({ id: 'd', order_state_before: 'paid' }).stateBefore).toBe('paid');
    expect(mapDispute({ id: 'd' }).stateBefore).toBe('');
  });
  it('never offers to stop a paid order without giving the money back', () => {
    for (const s of ['paid', 'ready', 'out_for_delivery', 'returning']) {
      expect(disputeOutcomes(s)).toEqual(['continue', 'refund']);
    }
    expect(disputeOutcomes('awaiting_payment')).toEqual(['continue', 'refund', 'no_refund']);
    // Nothing left to continue once the order has ended.
    for (const s of ['delivered', 'collected', 'expired', 'cancelled', 'returned']) {
      expect(disputeOutcomes(s)).toEqual(['refund', 'no_refund']);
    }
    // An older server does not say: keep what the button did before.
    expect(disputeOutcomes('')).toEqual(['continue']);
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

describe('registerAdmin', () => {
  it('posts name+phone+password with role admin to /auth/register', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      access_token: 'tok', token_type: 'bearer',
      user: { id: 'u1', phone: '9876543210', name: 'Sathish', role: 'admin' },
    }), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await registerAdmin(' Sathish ', '98765 43210', 'secret1');
    expect(res.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_URL}/auth/register`);
    expect(JSON.parse(String(init.body))).toEqual({
      name: 'Sathish', phone: '9876543210', password: 'secret1', role: 'admin',
    });
  });

  it('surfaces 409 when the admin account already exists', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ detail: 'This mobile number is already registered. Please log in.' }),
      { status: 409 },
    )));
    const res = await registerAdmin('Sathish', '9876543210', 'secret1');
    expect(res).toMatchObject({ ok: false, status: 409 });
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

describe('password reset (#35)', () => {
  it('issues a code for phone + role and maps the response', async () => {
    setAdminToken('admin-tok');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      code: '12345678', expires_at: '2026-12-19T16:00:00+00:00',
      user: { id: 'u9', name: 'Ravi', phone: '9876543210', role: 'farmer' },
    }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await issuePasswordReset('98765 43210', 'farmer');
    expect(res.ok).toBe(true);
    expect(res.data).toEqual({ code: '12345678', expiresAt: '2026-12-19T16:00:00+00:00',
      user: { id: 'u9', name: 'Ravi', phone: '9876543210', role: 'farmer' } });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_URL}/admin/users/password-reset`);
    expect(JSON.parse(String(init.body))).toEqual({ phone: '9876543210', role: 'farmer' });
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer admin-tok');
  });

  it('maps issue errors to plain messages', () => {
    expect(issueResetError(404)).toMatch(/No account/);
    expect(issueResetError(409)).toMatch(/inactive/);
    expect(issueResetError(429)).toMatch(/Too many/);
    expect(issueResetError(0)).toMatch(/reach the server/);
    expect(issueResetError(500, 'boom')).toBe('boom');
  });

  it('admin reset with a code stores the new admin session', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      access_token: 'new-tok', token_type: 'bearer',
      user: { id: 'a1', phone: '9876543210', name: 'Admin', role: 'admin' },
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await resetAdminPassword('9876543210', '1234 5678', 'newpass7');
    expect(res.ok).toBe(true);
    expect(getAdminToken()).toBe('new-tok');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_URL}/auth/password/reset`);
    expect(JSON.parse(String(init.body))).toEqual({ phone: '9876543210', role: 'admin', code: '12345678', new_password: 'newpass7' });
  });

  it('admin reset failure keeps no token', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ detail: 'Invalid or expired reset code' }), { status: 400 })));
    const res = await resetAdminPassword('9876543210', '00000000', 'newpass7');
    expect(res.ok).toBe(false);
    expect(res.status).toBe(400);
    expect(getAdminToken()).toBeNull();
  });
});

describe('driver verification', () => {
  it('builds the licence photo link on the API origin', () => {
    const api = 'https://api.example.test/api/v1';
    expect(fileLink('/api/v1/files/u1?token=abc', api)).toBe('https://api.example.test/api/v1/files/u1?token=abc');
    expect(fileLink('https://other.test/x', api)).toBe('https://other.test/x');
    expect(fileLink(undefined, api)).toBeNull();
    expect(fileLink('javascript:alert(1)', api)).toBeNull();
  });

  it('flags expired and soon-expiring licences', () => {
    const now = new Date(2026, 11, 19, 15, 0);
    expect(licenceState('2026-12-18', now)).toBe('expired');
    expect(licenceState('2026-12-19', now)).toBe('soon');
    expect(licenceState('2027-01-18', now)).toBe('soon');
    expect(licenceState('2027-01-19', now)).toBe('ok');
    expect(licenceState(undefined, now)).toBe('missing');
    expect(licenceState('18/12/2026', now)).toBe('missing');
  });

  it('maps the licence photo from the driver row', () => {
    const d = normaliseDriver({ id: 'd1', status: 'pending', licence_photo_url: '/api/v1/files/u1?token=t',
      vehicle_number: 'TS29AB1234', licence_number: 'TS2920210001234', licence_expiry: '2030-01-01' });
    expect(d?.licencePhotoUrl).toBe('/api/v1/files/u1?token=t');
    expect(d?.vehicleNumber).toBe('TS29AB1234');
    expect(d?.licenceExpiry).toBe('2030-01-01');
  });
});

describe('delivery support code (#42)', () => {
  it('posts the reason and maps the code', async () => {
    setAdminToken('t');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ code: '482913', expires_at: '2026-12-19T17:00:00+00:00' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await issueDeliveryCode('o1', '  confirmed with son  ');
    expect(res.ok).toBe(true);
    expect(res.data).toEqual({ code: '482913', expiresAt: '2026-12-19T17:00:00+00:00' });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_URL}/admin/orders/o1/delivery-code`);
    expect(JSON.parse(String(init.body))).toEqual({ reason: 'confirmed with son' });
  });

  it('reports a refusal without a code', async () => {
    setAdminToken('t');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ detail: 'No delivery in progress (delivered)' }), { status: 409 })));
    const res = await issueDeliveryCode('o1', 'x y z');
    expect(res.ok).toBe(false);
    expect(res.data).toBeUndefined();
  });
});

describe('live trips board (#47)', () => {
  it('maps trips with their stuck flag, time in state and report flag', () => {
    const data = mapLiveTrips({
      thresholds: { pickup_minutes: 45, delivery_minutes: 90 },
      trips: [
        { id: 'o1', state: 'out_for_delivery', items: [], minutes_in_state: 181, stuck: true,
          stuck_reason: 'delivery_slow', has_report: false },
        { id: 'o2', state: 'out_for_delivery', items: [], minutes_in_state: 12, stuck: false,
          stuck_reason: null, has_report: true, report_kind: 'farmer_unavailable' },
        { id: 'o3', state: 'paid', items: [], stuck: true, stuck_reason: 'made_up' },
        { state: 'paid' },
      ],
    });
    expect(data.pickupMinutes).toBe(45);
    expect(data.deliveryMinutes).toBe(90);
    expect(data.trips.map((t) => t.id)).toEqual(['o1', 'o2', 'o3']);
    expect(data.trips[0]).toMatchObject({ stuck: true, stuckReason: 'delivery_slow', minutesInState: 181 });
    expect(data.trips[1]).toMatchObject({ hasReport: true, reportKind: 'farmer_unavailable', stuckReason: null });
    expect(data.trips[2]!.stuckReason).toBeNull();
    expect(data.trips[2]!.minutesInState).toBe(0);
  });

  it('falls back to the server defaults when thresholds are missing', () => {
    expect(mapLiveTrips(null)).toEqual({ pickupMinutes: 60, deliveryMinutes: 120, trips: [] });
  });

  it('formats time in state', () => {
    expect(minutesText(45)).toBe('45 min');
    expect(minutesText(60)).toBe('1 h');
    expect(minutesText(185)).toBe('3 h 5 min');
  });
});

describe('mapDeliveryStats (#56)', () => {
  it('keeps missing figures as null rather than zero', () => {
    const s = mapDeliveryStats({ days: 7, orders: 0, failed_rate: null, median_minutes_to_accept: null, drivers: [] });
    expect(s.failedRate).toBeNull();
    expect(s.medianMinutesToAccept).toBeNull();
    expect(s.orders).toBe(0);
  });
  it('maps totals and driver rows', () => {
    const s = mapDeliveryStats({
      days: 30, orders: 4, delivered: 3, failed_deliveries: 1, failed_rate: 0.25, avg_fee_paise: 15000,
      drivers: [{ driver_id: 'd1', name: 'Raju', accepted: 4, delivered: 3, returned: 1, released: 0, rating: 4.5, rating_count: 2 }],
    });
    expect(s.failedRate).toBe(0.25);
    expect(s.drivers[0]).toEqual(expect.objectContaining({ name: 'Raju', delivered: 3, rating: 4.5 }));
  });
});

describe('outbox visibility (#81)', () => {
  it('maps status counts and funnel, defaulting missing counts to zero', () => {
    const s = mapOutboxStats({
      days: 7, retention_days: 30,
      by_status: { pending: 2, done: 10, dead: 1 },
      funnel: [{ event_type: 'order.placed.v1', count: 3 }, { event_type: '', count: 9 }],
      oldest_pending_at: '2026-12-20T00:00:00Z',
    });
    expect(s.byStatus).toEqual({ pending: 2, processing: 0, done: 10, dead: 1 });
    expect(s.funnel).toEqual([{ eventType: 'order.placed.v1', count: 3 }]);
    expect(s.retentionDays).toBe(30);
    expect(mapOutboxStats(null).byStatus.dead).toBe(0);
    expect(mapOutboxStats(null).oldestPendingAt).toBeNull();
  });
  it('maps dead-event rows and drops malformed ones', () => {
    const rows = mapOutboxEvents([
      { id: 5, event_type: 'order.delivered.v1', aggregate_type: 'order', aggregate_id: 'o2',
        status: 'dead', attempts: 5, last_error: 'RuntimeError: boom', created_at: '2026-12-20T00:00:00Z' },
      { id: 0, event_type: 'junk' },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual(expect.objectContaining({ id: 5, attempts: 5, lastError: 'RuntimeError: boom' }));
    expect(mapOutboxEvents(null)).toEqual([]);
  });
});

describe('mapDemandReport (#54)', () => {
  it('maps weeks, villages and driver supply; empty payload stays zeroed', () => {
    const r = mapDemandReport({
      weeks_requested: 2, orders: 3, drivers_approved: 5, drivers_online: 2,
      fulfilment: { pickup: 1, delivery: 2 },
      weeks: [{ week_start: '2026-12-14', orders: 3, completed: 2, cancelled: 1,
        returned: 0, disputed: 1, in_progress: 0, completed_item_total_paise: 15000 }],
      villages: [{ village: 'Balemla', mandal: 'Suryapet', orders: 3, completed: 2 }],
      mandals: [{ mandal: 'Suryapet', orders: 3, completed: 2 }],
    });
    expect(r.weeks[0]?.completedItemTotalPaise).toBe(15000);
    expect(r.weeks[0]?.disputed).toBe(1);
    expect(r.villages[0]?.village).toBe('Balemla');
    expect(r.driversOnline).toBe(2);
    expect(mapDemandReport(null).weeks).toEqual([]);
  });
});

describe('adminFetch cache (#171)', () => {
  it('passes cache: no-store so catalogue edits show immediately', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await adminGet('/products?limit=200');
    expect(res.ok).toBe(true);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.cache).toBe('no-store');
  });
});

describe('admin audit paging (#394)', () => {
  it('builds offset paths and rejects bad offsets', () => {
    expect(ADMIN_AUDIT_PAGE).toBe(100);
    expect(adminAuditPath(0)).toBe('/admin/audit-log?limit=100&offset=0');
    expect(adminAuditPath(200)).toBe('/admin/audit-log?limit=100&offset=200');
    expect(() => adminAuditPath(-1)).toThrow();
    expect(() => adminAuditPath(1.5)).toThrow();
  });
  it('merges older pages deduped by id, keeping local entries on top', () => {
    const local = { id: 'a-local', time: 'now', actor: 'admin', action: 'did a thing' };
    const first = { id: '1', time: 't1', actor: 'admin', action: 'one' };
    const older = { id: '2', time: 't2', actor: 'admin', action: 'two' };
    expect(mergeAdminAudit([local, first], [first, older])).toEqual([local, first, older]);
    expect(mergeAdminAudit([first], [])).toEqual([first]);
  });
});

describe('mapAdminOverview (#359)', () => {
  it('maps server counts past the list page caps', () => {
    expect(mapAdminOverview({
      shops_pending: 272, shops_approved: 3, drivers_approved: 4,
      orders: 105, disputes_open: 101,
    })).toEqual({
      shopsPending: 272, shopsApproved: 3, driversApproved: 4,
      orders: 105, disputesOpen: 101,
    });
  });
  it('defaults missing or invalid counts to zero, never negative', () => {
    expect(mapAdminOverview(null)).toEqual({
      shopsPending: 0, shopsApproved: 0, driversApproved: 0, orders: 0, disputesOpen: 0,
    });
    expect(mapAdminOverview({ orders: -2, disputes_open: 'x' }).orders).toBe(0);
  });
});

describe('admin orders paging (#374)', () => {
  it('builds offset path and rejects bad offsets', () => {
    expect(adminOrdersPath(100)).toBe('/admin/orders?limit=100&offset=100');
    expect(() => adminOrdersPath(-1)).toThrow();
    expect(() => adminOrdersPath(1.5)).toThrow();
  });
  it('merges pages deduped by id, keeping order', () => {
    const a=[{id:'o2'},{id:'o1'}] as never[]; const b=[{id:'o1'},{id:'o0'}] as never[];
    expect(mergeAdminOrders(a,b).map(o=>o.id)).toEqual(['o2','o1','o0']);
  });
  it('fetches the older page at the given offset', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([{id:'o0',state:'delivered'}]), {status:200}));
    vi.stubGlobal('fetch', fetchMock);
    const res = await fetchOlderAdminOrders(100);
    expect(res.ok).toBe(true);
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe(`${API_URL}/admin/orders?limit=100&offset=100`);  });
});
