// Admin API layer: live backend by default, explicit demo fallback.
//
// Default base URL is the LIVE backend so the GitHub Pages build
// (satishkodidela.github.io/Ruthulink) works with no build-time env;
// override with VITE_API_URL for a local backend (see .env.example).
// Production CORS on the backend already allows the Pages origin.
//
// Auth: phone + password against POST /auth/login with role "admin"
// (backend only accepts phones in ADMIN_PHONES). The JWT is kept in
// sessionStorage (cleared on tab close / logout) and sent as Bearer on
// every call — previously no token was ever attached, so every admin
// call 401'd and was silently reported as "API unreachable".
// Demo mode (no token) still reads the public live directory/products/
// villages, but actions stay local and are labelled as such in the UI.
// No secrets are hard-coded here.
import {
  normaliseDriver, normaliseOrder, normaliseProduct, normaliseShop,
  type Driver, type Order, type Product, type Shop, type Village,
} from '@rythulink/api';
import type { FeeRules } from './lib';

export const LIVE_API_URL = 'https://ruthulink.17211a04a5.workers.dev/api/v1';
export const API_URL: string =
  ((import.meta.env.VITE_API_URL as string | undefined) || LIVE_API_URL).replace(/\/+$/, '');

// Render free tier cold-starts can take ~30-50s; the old 2.5s timeout made
// the live API look permanently down. Login/data loads get the long budget.
const TIMEOUT_MS = 45_000;
const TOKEN_KEY = 'rythulink.admin.token';

let memoryToken: string | null = null;
export function getAdminToken(): string | null {
  if (memoryToken) return memoryToken;
  try { memoryToken = sessionStorage.getItem(TOKEN_KEY); } catch { /* private mode */ }
  return memoryToken;
}
export function setAdminToken(token: string | null): void {
  memoryToken = token;
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch { /* private mode: memory only */ }
}

export interface AdminResult<T> {
  ok: boolean;
  data?: T;
  /** HTTP status, or 0 for network/timeout (API unreachable). */
  status: number;
  error?: string;
}

function errorDetail(body: unknown, fallback: string): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string' && detail) return detail;
  if (Array.isArray(detail)) { // FastAPI 422 validation list
    const msgs = detail.map((d) => (d as { msg?: unknown })?.msg)
      .filter((m): m is string => typeof m === 'string');
    if (msgs.length) return msgs.join('; ');
  }
  return fallback;
}

export async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<AdminResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const token = getAdminToken();
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      // Admin always wants live data: catalogue GETs are publicly cacheable
      // for farmers (#171), but an MRP/village edit must show on reload.
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
    });
    const text = await res.text();
    let body: unknown = null;
    if (text) { try { body = JSON.parse(text); } catch { body = null; } }
    if (!res.ok) {
      return { ok: false, status: res.status, error: errorDetail(body, res.statusText || `HTTP ${res.status}`) };
    }
    return { ok: true, status: res.status, data: body as T };
  } catch {
    return { ok: false, status: 0, error: 'API unreachable (network error or timeout — the free-tier server may still be waking up).' };
  } finally {
    clearTimeout(timer);
  }
}

export const adminPost = <T = unknown>(path: string, body?: unknown): Promise<AdminResult<T>> =>
  adminFetch<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
export const adminPatch = <T = unknown>(path: string, body: unknown): Promise<AdminResult<T>> =>
  adminFetch<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
export const adminGet = <T = unknown>(path: string): Promise<AdminResult<T>> => adminFetch<T>(path);

export interface AdminUser {
  id: string; phone: string | null; name: string; role: string;
  /** Google linked / password set (#264); booleans only. */
  google_linked?: boolean; has_password?: boolean;
}

/**
 * Phone+password admin login. On success the JWT is stored and the user
 * returned. status 0 = unreachable (caller may offer demo mode);
 * 401/403 = server reached but credentials/allowlist rejected — that must
 * NOT silently fall back to demo.
 */
async function adminAuth(
  path: '/auth/login' | '/auth/register' | '/auth/google',
  body: Record<string, string>,
): Promise<AdminResult<AdminUser>> {
  const res = await adminPost<{ access_token: string; user: AdminUser }>(path, body);
  if (!res.ok || !res.data) return { ok: false, status: res.status, error: res.error };
  if (res.data.user?.role !== 'admin' || !res.data.access_token) {
    return { ok: false, status: res.status, error: 'Server did not return an admin session.' };
  }
  setAdminToken(res.data.access_token);
  return { ok: true, status: res.status, data: res.data.user };
}

export async function loginAdmin(phone: string, password: string): Promise<AdminResult<AdminUser>> {
  return adminAuth('/auth/login', {
    phone: phone.replace(/\s/g, ''), password, role: 'admin',
  });
}

/**
 * Google sign-in (#268). The backend signs in only an active admin who
 * already linked this Google account (POST /me/google) and whose phone is
 * still in ADMIN_PHONES; 403 otherwise, 503 while GOOGLE_CLIENT_IDS is unset.
 */
export async function loginAdminWithGoogle(idToken: string): Promise<AdminResult<AdminUser>> {
  return adminAuth('/auth/google', { id_token: idToken, role: 'admin' });
}

/** Signed-in admin, incl. google_linked / has_password. */
export const fetchAdminMe = () => adminGet<AdminUser>('/me');

/** Link / unlink Google on the signed-in admin account (#264). */
export async function linkAdminGoogle(idToken: string): Promise<AdminResult<AdminUser>> {
  const res = await adminPost<{ linked: boolean; user: AdminUser }>('/me/google', { id_token: idToken });
  return res.ok && res.data ? { ok: true, status: res.status, data: res.data.user } : { ok: false, status: res.status, error: res.error };
}
export async function unlinkAdminGoogle(): Promise<AdminResult<AdminUser>> {
  const res = await adminFetch<{ linked: boolean; user: AdminUser }>('/me/google', { method: 'DELETE' });
  return res.ok && res.data ? { ok: true, status: res.status, data: res.data.user } : { ok: false, status: res.status, error: res.error };
}

/**
 * First-time admin account creation. The backend only accepts role
 * "admin" for phones on the ADMIN_PHONES allowlist (403 otherwise), and
 * accounts are per phone+role — registering in the farmer app creates a
 * farmer account and can never log in here, so this panel needs its own
 * register path or the first admin can never get in.
 */
export async function registerAdmin(
  name: string, phone: string, password: string,
): Promise<AdminResult<AdminUser>> {
  return adminAuth('/auth/register', {
    name: name.trim(), phone: phone.replace(/\s/g, ''), password, role: 'admin',
  });
}

/* ---- Password reset (#3 backend, #35 panel) ---- */

export type ResetRole = 'farmer' | 'shop' | 'driver' | 'admin';
export interface IssuedResetCode {
  code: string;
  expiresAt: string;
  user: { id: string; name: string; phone: string | null; role: string };
}

/** Admin issues a one-time code for an account (shown once, never stored). */
export async function issuePasswordReset(phone: string, role: ResetRole): Promise<AdminResult<IssuedResetCode>> {
  const res = await adminPost<{ code: string; expires_at: string; user: IssuedResetCode['user'] }>(
    '/admin/users/password-reset', { phone: phone.replace(/\s/g, ''), role },
  );
  if (!res.ok || !res.data) return { ok: false, status: res.status, error: res.error };
  return { ok: true, status: res.status, data: { code: res.data.code, expiresAt: res.data.expires_at, user: res.data.user } };
}

/**
 * Admin sets a new password with a one-time code (from another admin or the
 * admin_recovery command, #19). On success this is a normal admin session.
 */
export async function resetAdminPassword(
  phone: string, code: string, newPassword: string,
): Promise<AdminResult<AdminUser>> {
  const res = await adminPost<{ access_token: string; user: AdminUser }>('/auth/password/reset', {
    phone: phone.replace(/\s/g, ''), role: 'admin', code: code.replace(/\s/g, ''), new_password: newPassword,
  });
  if (!res.ok || !res.data) return { ok: false, status: res.status, error: res.error };
  if (res.data.user?.role !== 'admin' || !res.data.access_token) {
    return { ok: false, status: res.status, error: 'Server did not return an admin session.' };
  }
  setAdminToken(res.data.access_token);
  return { ok: true, status: res.status, data: res.data.user };
}

/** Friendly message for the reset-code issue errors. */
export function issueResetError(status: number, fallback?: string): string {
  if (status === 404) return 'No account with this mobile number and role.';
  if (status === 409) return 'This account is inactive or deleted.';
  if (status === 429) return 'Too many reset codes issued in the last hour. Try again later.';
  if (status === 401 || status === 403) return 'Your admin session has ended. Log in again.';
  if (status === 0) return 'Could not reach the server. Try again in a minute.';
  return fallback ?? 'Could not issue a reset code.';
}

export interface AdminDispute {
  id: string; orderId: string; farmerName: string; shopName: string;
  reason: string; status: 'open' | 'resolved'; raisedAt: string;
  /** The state the order was in when the farmer complained (open ones only). */
  stateBefore: string;
}
export type DisputeOutcome = 'continue' | 'refund' | 'no_refund';
/** Outcomes the server accepts for a complaint (#710). A paid order is never
 *  stopped without giving the money back, so "no refund" is not offered. */
export function disputeOutcomes(stateBefore: string): DisputeOutcome[] {
  if (['paid', 'ready', 'out_for_delivery', 'returning'].includes(stateBefore)) return ['continue', 'refund'];
  if (stateBefore === 'awaiting_payment') return ['continue', 'refund', 'no_refund'];
  if (!stateBefore) return ['continue'];
  return ['refund', 'no_refund'];
}
export interface AdminAuditEntry { id: string; time: string; actor: string; action: string }

type Row = Record<string, unknown>;
const rows = (data: unknown): Row[] => (Array.isArray(data) ? (data as Row[]) : []);
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export function mapDispute(r: Row): AdminDispute {
  return {
    id: str(r.id), orderId: str(r.order_id ?? r.orderId),
    farmerName: str(r.farmerName ?? r.farmer_name), shopName: str(r.shopName ?? r.shop_name),
    reason: str(r.reason), status: str(r.status) === 'resolved' ? 'resolved' : 'open',
    raisedAt: str(r.created_at ?? r.raisedAt), stateBefore: str(r.order_state_before),
  };
}
export function mapAuditEntry(r: Row): AdminAuditEntry {
  const detail = str(r.detail);
  return {
    id: str(r.id), time: str(r.created_at),
    actor: str(r.actor_role) || 'admin',
    action: [str(r.action), str(r.entity), str(r.entity_id), detail && `— ${detail}`]
      .filter(Boolean).join(' '),
  };
}
/** Backend fee-rule row {id, base_paise, per_km_paise, round_to_paise, active}. */
export function mapFeeRule(r: Row): { id: string; rules: FeeRules; active: boolean } {
  return {
    id: str(r.id),
    rules: {
      baseFeePaise: Number(r.base_paise ?? 0),
      perKmPaise: Number(r.per_km_paise ?? 0),
      roundingPaise: Number(r.round_to_paise ?? 0),
      lightBaseFeePaise: r.light_base_paise === null || r.light_base_paise === undefined
        ? null : Number(r.light_base_paise),
      lightMaxKg: Number(r.light_max_kg ?? 40) || 40,
    },
    active: r.active !== false,
  };
}
export const feeRuleBody = (rules: FeeRules) => ({
  base_paise: rules.baseFeePaise,
  per_km_paise: rules.perKmPaise,
  round_to_paise: rules.roundingPaise,
  light_base_paise: rules.lightBaseFeePaise,
  light_max_kg: rules.lightMaxKg,
  active: true,
});

/** Server-side stat-card counts (#359). The list loads below are capped
 * (orders/disputes 100, shops/drivers 500), so the overview cards must
 * not count the loaded arrays — they undercount past the cap. */
export interface AdminOverview {
  shopsPending: number; shopsApproved: number; driversApproved: number;
  orders: number; disputesOpen: number;
}

export function mapAdminOverview(data: unknown): AdminOverview {
  const b = (data && typeof data === 'object' ? data : {}) as Row;
  const n = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;
  return {
    shopsPending: n(b.shops_pending), shopsApproved: n(b.shops_approved),
    driversApproved: n(b.drivers_approved), orders: n(b.orders),
    disputesOpen: n(b.disputes_open),
  };
}

export interface LiveData {
  shops?: Shop[]; products?: Product[]; villages?: Village[];
  drivers?: Driver[]; orders?: Order[]; disputes?: AdminDispute[];
  audit?: AdminAuditEntry[]; feeRule?: { id: string; rules: FeeRules };
  overview?: AdminOverview;
  /** Human-readable per-endpoint failures, for the banner. */
  failures: string[];
}

/**
 * Load whatever the API will give us. Public endpoints (directory,
 * products, villages) work without a token — that is how the approval
 * queue shows the 272 pending live shops even in demo mode. Admin-only
 * collections are fetched only with a token; anything that fails is
 * reported in `failures` and the caller keeps demo data for it, labelled.
 */
export async function fetchLiveData(withAdmin: boolean): Promise<LiveData> {
  const out: LiveData = { failures: [] };
  const jobs: Array<Promise<void>> = [];
  const load = <T>(label: string, path: string, apply: (data: T) => void) => {
    jobs.push(adminGet<T>(path).then((res) => {
      if (res.ok && res.data !== undefined) apply(res.data);
      else out.failures.push(`${label}: ${res.error ?? `HTTP ${res.status}`}`);
    }));
  };
  // Admin shop rows include UPI/document fields; public directory strips them.
  load<Row[]>('shops', withAdmin ? '/admin/shops' : '/shops/directory?limit=500',
    (d) => { out.shops = rows(d).map(normaliseShop).filter((x): x is Shop => x !== null); });
  load<Row[]>('products', '/products?limit=200',
    (d) => { out.products = rows(d).map(normaliseProduct).filter((x): x is Product => x !== null); });
  load<Row[]>('villages', '/villages?limit=500', (d) => {
    out.villages = rows(d).map((r) => ({
      id: str(r.id), name: str(r.name), nameTe: str(r.nameTe ?? r.name_te),
      mandal: str(r.mandal), lat: Number(r.lat) || 0, lng: Number(r.lng) || 0,
    })).filter((v) => v.id);
  });
  if (withAdmin) {
    load<unknown>('overview counts', '/admin/overview',
      (d) => { out.overview = mapAdminOverview(d); });
    load<Row[]>('drivers', '/admin/drivers',
      (d) => { out.drivers = rows(d).map(normaliseDriver).filter((x): x is Driver => x !== null); });
    load<Row[]>('orders', adminOrdersPath(0),
      (d) => { out.orders = rows(d).map(normaliseOrder).filter((x): x is Order => x !== null); });
    load<Row[]>('disputes', '/admin/disputes', (d) => { out.disputes = rows(d).map(mapDispute); });
    load<Row[]>('audit log', adminAuditPath(0), (d) => { out.audit = rows(d).map(mapAuditEntry); });
    load<Row[]>('fee rules', '/admin/fee-rules', (d) => {
      const all = rows(d).map(mapFeeRule);
      const active = all.find((r) => r.active) ?? all[0];
      if (active) out.feeRule = { id: active.id, rules: active.rules };
    });
  }
  await Promise.all(jobs);
  return out;
}

export const ADMIN_AUDIT_PAGE = 100;

/** Older-audit page path (#394); offset is server entries already loaded. */
export function adminAuditPath(offset: number): string {
  if (!Number.isInteger(offset) || offset < 0) throw new Error('offset must be a non-negative integer');
  return `/admin/audit-log?limit=${ADMIN_AUDIT_PAGE}&offset=${offset}`;
}

export function mergeAdminAudit(existing: AdminAuditEntry[], page: AdminAuditEntry[]): AdminAuditEntry[] {
  const seen = new Set(existing.map((e) => e.id));
  return [...existing, ...page.filter((e) => !seen.has(e.id))];
}

export async function fetchOlderAdminAudit(offset: number): Promise<AdminResult<AdminAuditEntry[]>> {
  const res = await adminGet<Row[]>(adminAuditPath(offset));
  if (!res.ok || res.data === undefined) return { ok: false, status: res.status, error: res.error };
  return { ok: true, status: res.status, data: rows(res.data).map(mapAuditEntry) };
}

// --- Driver verification -----------------------------------------------------

/** Absolute link for a server-relative signed file path ("/api/v1/files/..."). */
export const ADMIN_ORDERS_PAGE = 100;

/** Older-orders page path (#374); offset is the count already loaded. */
export function adminOrdersPath(offset: number): string {
  if (!Number.isInteger(offset) || offset < 0) throw new Error('offset must be a non-negative integer');
  return `/admin/orders?limit=${ADMIN_ORDERS_PAGE}&offset=${offset}`;
}

export function mergeAdminOrders(existing: Order[], page: Order[]): Order[] {
  const seen = new Set(existing.map((o) => o.id));
  return [...existing, ...page.filter((o) => !seen.has(o.id))];
}

export async function fetchOlderAdminOrders(offset: number): Promise<AdminResult<Order[]>> {
  const res = await adminGet<Row[]>(adminOrdersPath(offset));
  if (!res.ok || res.data === undefined) return { ok: false, status: res.status, error: res.error };
  return { ok: true, status: res.status,
    data: rows(res.data).map(normaliseOrder).filter((x): x is Order => x !== null) };
}

export function fileLink(path: string | undefined, apiUrl: string = API_URL): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  if (!path.startsWith('/')) return null;
  const origin = /^(https?:\/\/[^/]+)/.exec(apiUrl)?.[1];
  return origin ? `${origin}${path}` : null;
}

export type LicenceState = 'missing' | 'expired' | 'soon' | 'ok';

/** How a driving licence expiry (YYYY-MM-DD) stands today; "soon" = within 30 days. */
export function licenceState(expiry: string | undefined, now: Date = new Date()): LicenceState {
  if (!expiry || !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) return 'missing';
  const [y, m, d] = expiry.split('-').map(Number) as [number, number, number];
  const end = new Date(y, m - 1, d).getTime();
  if (!Number.isFinite(end)) return 'missing';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((end - today) / 86_400_000);
  if (days < 0) return 'expired';
  if (days <= 30) return 'soon';
  return 'ok';
}

// --- Delivery support code (#42) ---------------------------------------------

export interface DeliveryCode { code: string; expiresAt: string }

/** Issue a one-time 6-digit delivery code after confirming the handover with the farmer another way. */
export async function issueDeliveryCode(orderId: string, reason: string): Promise<AdminResult<DeliveryCode>> {
  const res = await adminPost<{ code: string; expires_at: string }>(
    `/admin/orders/${orderId}/delivery-code`, { reason: reason.trim() },
  );
  if (!res.ok || !res.data) return { ok: false, status: res.status, error: res.error };
  return { ok: true, status: res.status, data: { code: res.data.code, expiresAt: res.data.expires_at } };
}

// --- Live trips board (#47) ---------------------------------------------------

export type StuckReason = 'no_driver' | 'not_paid' | 'not_picked_up' | 'delivery_slow' | 'return_slow';
export interface LiveTrip extends Order {
  minutesInState: number; stuck: boolean; stuckReason: StuckReason | null; hasReport: boolean;
}
export interface LiveTrips { pickupMinutes: number; deliveryMinutes: number; trips: LiveTrip[] }

const STUCK_REASONS: readonly StuckReason[] = ['no_driver', 'not_paid', 'not_picked_up', 'delivery_slow', 'return_slow'];

export function mapLiveTrips(data: unknown): LiveTrips {
  const body = (data && typeof data === 'object' ? data : {}) as Row;
  const th = (body.thresholds && typeof body.thresholds === 'object' ? body.thresholds : {}) as Row;
  const trips: LiveTrip[] = [];
  for (const r of rows(body.trips)) {
    const o = normaliseOrder(r);
    if (!o) continue;
    const reason = str(r.stuckReason ?? r.stuck_reason) as StuckReason;
    const minutes = Number(r.minutesInState ?? r.minutes_in_state);
    trips.push({
      ...o,
      minutesInState: Number.isFinite(minutes) && minutes > 0 ? Math.floor(minutes) : 0,
      stuck: Boolean(r.stuck),
      stuckReason: STUCK_REASONS.includes(reason) ? reason : null,
      hasReport: Boolean(r.hasReport ?? r.has_report),
    });
  }
  return {
    pickupMinutes: Number(th.pickup_minutes) || 60,
    deliveryMinutes: Number(th.delivery_minutes) || 120,
    trips,
  };
}

export async function fetchLiveTrips(): Promise<AdminResult<LiveTrips>> {
  const res = await adminGet<unknown>('/admin/trips/live');
  if (!res.ok) return { ok: false, status: res.status, error: res.error };
  return { ok: true, status: res.status, data: mapLiveTrips(res.data) };
}

/** Delivery numbers for operations (#56). A null figure means no samples yet. */
export interface DriverStatRow {
  driverId: string; name: string; accepted: number; delivered: number; returned: number;
  released: number; rating: number | null; ratingCount: number;
}
export interface DeliveryStats {
  days: number; orders: number; delivered: number; failedDeliveries: number; failedRate: number | null;
  released: number; cancelledBeforeDriver: number;
  medianMinutesToAccept: number | null; medianMinutesWaitAtShop: number | null; medianMinutesOnRoad: number | null;
  avgKmPerTrip: number | null; avgFeePaise: number | null; drivers: DriverStatRow[];
}
const numOrNull = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
const count = (v: unknown): number => numOrNull(v) ?? 0;

export function mapDeliveryStats(data: unknown): DeliveryStats {
  const b = (data && typeof data === 'object' ? data : {}) as Row;
  return {
    days: count(b.days), orders: count(b.orders), delivered: count(b.delivered),
    failedDeliveries: count(b.failed_deliveries), failedRate: numOrNull(b.failed_rate),
    released: count(b.released), cancelledBeforeDriver: count(b.cancelled_before_driver),
    medianMinutesToAccept: numOrNull(b.median_minutes_to_accept),
    medianMinutesWaitAtShop: numOrNull(b.median_minutes_wait_at_shop),
    medianMinutesOnRoad: numOrNull(b.median_minutes_on_road),
    avgKmPerTrip: numOrNull(b.avg_km_per_trip), avgFeePaise: numOrNull(b.avg_fee_paise),
    drivers: rows(b.drivers).map((r) => ({
      driverId: String(r.driver_id ?? ''), name: String(r.name ?? ''), accepted: count(r.accepted),
      delivered: count(r.delivered), returned: count(r.returned), released: count(r.released),
      rating: numOrNull(r.rating), ratingCount: count(r.rating_count),
    })),
  };
}

export async function fetchDeliveryStats(days: number): Promise<AdminResult<DeliveryStats>> {
  const res = await adminGet<unknown>(`/admin/delivery-stats?days=${encodeURIComponent(String(days))}`);
  if (!res.ok) return { ok: false, status: res.status, error: res.error };
  return { ok: true, status: res.status, data: mapDeliveryStats(res.data) };
}

/** Event outbox / dead-letter visibility (#81). Counts are real rows only;
 * the funnel covers the requested window (done events are pruned after the
 * retention window, so it is never presented as all-time). */
export interface OutboxEventRow {
  id: number; eventType: string; aggregateType: string; aggregateId: string;
  status: string; attempts: number; lastError: string | null; createdAt: string;
}
export interface OutboxStats {
  days: number; retentionDays: number;
  byStatus: { pending: number; processing: number; done: number; dead: number };
  funnel: { eventType: string; count: number }[];
  oldestPendingAt: string | null;
}

export function mapOutboxStats(data: unknown): OutboxStats {
  const b = (data && typeof data === 'object' ? data : {}) as Row;
  const s = (b.by_status && typeof b.by_status === 'object' ? b.by_status : {}) as Row;
  return {
    days: count(b.days), retentionDays: count(b.retention_days),
    byStatus: {
      pending: count(s.pending), processing: count(s.processing),
      done: count(s.done), dead: count(s.dead),
    },
    funnel: rows(b.funnel).map((r) => ({
      eventType: String(r.event_type ?? ''), count: count(r.count),
    })).filter((r) => r.eventType),
    oldestPendingAt: typeof b.oldest_pending_at === 'string' ? b.oldest_pending_at : null,
  };
}

export function mapOutboxEvents(data: unknown): OutboxEventRow[] {
  return rows(data).map((r) => ({
    id: count(r.id), eventType: String(r.event_type ?? ''),
    aggregateType: String(r.aggregate_type ?? ''), aggregateId: String(r.aggregate_id ?? ''),
    status: String(r.status ?? ''), attempts: count(r.attempts),
    lastError: typeof r.last_error === 'string' ? r.last_error : null,
    createdAt: String(r.created_at ?? ''),
  })).filter((r) => r.id > 0);
}

export async function fetchOutboxStats(days: number): Promise<AdminResult<OutboxStats>> {
  const res = await adminGet<unknown>(`/admin/outbox/stats?days=${encodeURIComponent(String(days))}`);
  if (!res.ok) return { ok: false, status: res.status, error: res.error };
  return { ok: true, status: res.status, data: mapOutboxStats(res.data) };
}

export async function fetchDeadOutboxEvents(): Promise<AdminResult<OutboxEventRow[]>> {
  const res = await adminGet<unknown>('/admin/outbox?status=dead&limit=100');
  if (!res.ok) return { ok: false, status: res.status, error: res.error };
  return { ok: true, status: res.status, data: mapOutboxEvents(res.data) };
}

export async function replayOutboxEvent(id: number): Promise<AdminResult<unknown>> {
  return adminPost(`/admin/outbox/${encodeURIComponent(String(id))}/replay`);
}

/** Peak-season demand (#54): real orders by IST week, village and mandal. */
export interface DemandWeek {
  weekStart: string; orders: number; completed: number; cancelled: number;
  returned: number; disputed: number; inProgress: number; completedItemTotalPaise: number;
}
export interface DemandReport {
  weeksRequested: number; orders: number; driversApproved: number; driversOnline: number;
  pickup: number; delivery: number; weeks: DemandWeek[];
  villages: { village: string; mandal: string; orders: number; completed: number }[];
  mandals: { mandal: string; orders: number; completed: number }[];
}

export function mapDemandReport(data: unknown): DemandReport {
  const b = (data && typeof data === 'object' ? data : {}) as Row;
  const f = (b.fulfilment && typeof b.fulfilment === 'object' ? b.fulfilment : {}) as Row;
  return {
    weeksRequested: count(b.weeks_requested), orders: count(b.orders),
    driversApproved: count(b.drivers_approved), driversOnline: count(b.drivers_online),
    pickup: count(f.pickup), delivery: count(f.delivery),
    weeks: rows(b.weeks).map((r) => ({
      weekStart: String(r.week_start ?? ''), orders: count(r.orders),
      completed: count(r.completed), cancelled: count(r.cancelled),
      returned: count(r.returned), disputed: count(r.disputed), inProgress: count(r.in_progress),
      completedItemTotalPaise: count(r.completed_item_total_paise),
    })),
    villages: rows(b.villages).map((r) => ({
      village: String(r.village ?? ''), mandal: String(r.mandal ?? ''),
      orders: count(r.orders), completed: count(r.completed),
    })),
    mandals: rows(b.mandals).map((r) => ({
      mandal: String(r.mandal ?? ''), orders: count(r.orders), completed: count(r.completed),
    })),
  };
}

export async function fetchDemandReport(weeks: number): Promise<AdminResult<DemandReport>> {
  const res = await adminGet<unknown>(`/admin/demand?weeks=${encodeURIComponent(String(weeks))}`);
  if (!res.ok) return { ok: false, status: res.status, error: res.error };
  return { ok: true, status: res.status, data: mapDemandReport(res.data) };
}

/** "45 min" / "3 h 5 min" for the time a trip has spent in its state. */
export function minutesText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60); const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
