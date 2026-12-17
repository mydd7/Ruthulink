// Typed API client + offline action queue.
// Demo mode (EXPO_PUBLIC_DEMO_MODE=1, default in .env.example) or an
// unreachable API falls back to seeded demo data so the apps run keyless.
declare const process: { env?: Record<string, string | undefined> } | undefined;
export const API_BASE =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) || 'https://rythulink-api.onrender.com/api/v1';
export const DEMO_MODE =
  typeof process === 'undefined' || process.env?.EXPO_PUBLIC_DEMO_MODE === '1';

let token: string | null = null;
export const setToken = (t: string | null) => { token = t; };

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    let detail = res.statusText;
    try { detail = ((await res.json()) as { detail?: string }).detail ?? detail; } catch { /* ignore */ }
    throw new ApiError(res.status, detail);
  }
  return (await res.json()) as T;
}

// --- Offline queue: mutations made offline are persisted and retried. ---
export interface QueuedAction { id: string; path: string; method: string; body?: unknown; queuedAt: number; }
const KEY = 'rythulink.queue';
let memoryQueue: QueuedAction[] = [];
function load(): QueuedAction[] {
  try {
    const raw = (globalThis as { localStorage?: Storage }).localStorage?.getItem(KEY);
    if (raw) return JSON.parse(raw) as QueuedAction[];
  } catch { /* native: in-memory (see DECISIONS) */ }
  return memoryQueue;
}
function save(q: QueuedAction[]) {
  memoryQueue = q;
  try { (globalThis as { localStorage?: Storage }).localStorage?.setItem(KEY, JSON.stringify(q)); } catch { /* ignore */ }
}
export const queueAction = (a: Omit<QueuedAction, 'id' | 'queuedAt'>) => {
  const q = load(); q.push({ ...a, id: `${Date.now()}-${q.length}`, queuedAt: Date.now() }); save(q);
  return q.length;
};
export const queuedCount = () => load().length;
export async function flushQueue(): Promise<number> {
  const q = load(); const remaining: QueuedAction[] = [];
  for (const a of q) {
    try { await api(a.path, { method: a.method, body: a.body ? JSON.stringify(a.body) : undefined }); }
    catch { remaining.push(a); }
  }
  save(remaining);
  return q.length - remaining.length;
}
/** POST that queues instead of failing when the network is down. */
export async function apiOrQueue<T>(path: string, body?: unknown): Promise<{ queued: boolean; data?: T }> {
  try { return { queued: false, data: await api<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }) }; }
  catch (e) {
    if (e instanceof ApiError) throw e; // server said no — surface it
    queueAction({ path, method: 'POST', body });
    return { queued: true };
  }
}

import type { Product } from './types';
/** Live catalogue from backend; demo/offline fallback handled by caller. */
export async function fetchProducts(): Promise<Product[]> {
  const rows = await api<Array<Record<string, unknown>>>('/products');
  return rows.map((r) => ({
    id: String(r.id), name: String(r.name), nameTe: String(r.nameTe ?? ''),
    category: String(r.category), unit: String(r.unit ?? 'bag'),
    weightKg: Number(r.weightKg ?? 0), mrpPaise: Number(r.mrpPaise ?? 0),
    subsidised: Boolean(r.subsidised), availabilityOnly: Boolean(r.availabilityOnly),
    description: String(r.description ?? ''),
  }));
}
