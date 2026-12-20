// Session / token / offline-queue persistence.
//
// Apps pass an expo-secure-store adapter (already a dependency in all three
// apps; no new native deps). Web falls back to localStorage. Everything is
// best-effort: a storage failure must never crash or block the app, it just
// means the next launch starts as guest with an empty queue.
import {
  getToken, hydrateQueue, registerQueuePersister, setToken, type QueuedAction,
} from './client';
import { useSession, type Session } from './session';

export interface KVAdapter {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  del: (key: string) => Promise<void>;
}

const SESSION_KEY = 'rythulink.session.v1';
const QUEUE_KEY = 'rythulink.queue.v1';
const CHUNK = 900; // expo-secure-store values are size-limited on iOS

function webAdapter(): KVAdapter | null {
  try {
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (!ls) return null;
    return {
      get: async (k) => ls.getItem(k),
      set: async (k, v) => { ls.setItem(k, v); },
      del: async (k) => { ls.removeItem(k); },
    };
  } catch { return null; }
}

/** Chunked write so larger payloads (cart) fit secure-store limits. */
export async function kvSetChunked(kv: KVAdapter, key: string, value: string): Promise<void> {
  const chunks = Math.max(1, Math.ceil(value.length / CHUNK));
  await kv.set(`${key}.n`, String(chunks));
  for (let i = 0; i < chunks; i += 1) {
    await kv.set(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
  }
}
export async function kvGetChunked(kv: KVAdapter, key: string): Promise<string | null> {
  const n = Number(await kv.get(`${key}.n`));
  if (!Number.isFinite(n) || n < 1 || n > 64) return null;
  let out = '';
  for (let i = 0; i < n; i += 1) {
    const part = await kv.get(`${key}.${i}`);
    if (part === null) return null;
    out += part;
  }
  return out;
}

interface PersistedSession {
  token: string | null;
  phone: string; email: string; name: string; villageId: string;
  role: Session['role']; loggedIn: boolean;
  contactPhone?: string;
  district: string; mandal: string; villageName: string;
  latitude: number | null; longitude: number | null;
  locationSource: Session['locationSource'];
}

/** True when a JWT's exp claim is in the past (unparseable = keep). */
export function tokenExpired(token: string): boolean {
  try {
    const payload = token.split('.')[1];
    if (!payload) return false;
    const json = JSON.parse(
      decodeURIComponent(
        atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
          .split('').map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`).join(''),
      ),
    ) as { exp?: unknown };
    return typeof json.exp === 'number' && json.exp * 1000 <= Date.now();
  } catch { return false; }
}

let started = false;

/**
 * Hydrate session+token+queue, then keep them saved on every change.
 * Safe to call once from each app layout; later calls are no-ops.
 * Returns the adapter in use (for app-level state like the farmer cart).
 */
export async function initPersistence(adapter?: KVAdapter | null): Promise<KVAdapter | null> {
  const kv = adapter ?? webAdapter();
  if (!kv || started) return kv;
  started = true;

  try {
    const rawQueue = await kvGetChunked(kv, QUEUE_KEY);
    if (rawQueue) hydrateQueue(JSON.parse(rawQueue) as QueuedAction[]);
  } catch { /* ignore */ }
  registerQueuePersister((q) => {
    void kvSetChunked(kv, QUEUE_KEY, JSON.stringify(q)).catch(() => undefined);
  });

  try {
    const raw = await kv.get(SESSION_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<PersistedSession>;
      const current = useSession.getState();
      // Don't clobber a login/location the user already made this launch.
      if (!current.loggedIn && !current.locationSource) {
        const token = typeof saved.token === 'string' && saved.token ? saved.token : null;
        const usable = token && !tokenExpired(token) ? token : null;
        if (usable) setToken(usable);
        useSession.setState({
          phone: usable ? (saved.phone ?? '') : '',
          email: usable ? (saved.email ?? '') : '',
          contactPhone: usable ? (saved.contactPhone ?? '') : '',
          name: usable ? (saved.name ?? '') : '',
          villageId: saved.villageId ?? '',
          role: usable ? (saved.role ?? null) : null,
          loggedIn: Boolean(usable && saved.loggedIn),
          isGuest: !(usable && saved.loggedIn),
          district: saved.district || 'Suryapet',
          mandal: saved.mandal ?? '',
          villageName: saved.villageName ?? '',
          latitude: typeof saved.latitude === 'number' ? saved.latitude : null,
          longitude: typeof saved.longitude === 'number' ? saved.longitude : null,
          locationSource: saved.locationSource ?? null,
        });
      }
    }
  } catch { /* ignore */ }

  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    const s = useSession.getState();
    const payload: PersistedSession = {
      token: s.loggedIn ? getToken() : null,
      phone: s.phone, email: s.email, name: s.name, villageId: s.villageId,
      role: s.role, loggedIn: s.loggedIn, contactPhone: s.contactPhone,
      district: s.district, mandal: s.mandal, villageName: s.villageName,
      latitude: s.latitude, longitude: s.longitude,
      locationSource: s.locationSource,
    };
    void kv.set(SESSION_KEY, JSON.stringify(payload)).catch(() => undefined);
  };
  useSession.subscribe(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(save, 250);
  });
  save();
  return kv;
}
