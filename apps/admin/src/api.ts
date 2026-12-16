// Admin API calls with graceful demo fallback.
//
// Every action updates local state first, then attempts the real API at
// VITE_API_URL (default http://localhost:8000/api/v1, see docs/API_CONTRACT.md).
// If the API is unreachable or rejects the call, the panel stays in demo mode
// and says so in the banner — nothing crashes and no action is lost locally.
// No secrets are hard-coded; a real deployment must add the admin JWT here.

export const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000/api/v1';

const TIMEOUT_MS = 2500;

/** Attempts one API call. Resolves true only when the server accepted it. */
export async function tryAdminApi(path: string, init: RequestInit = {}): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
    return res.ok;
  } catch {
    return false; // offline / API down / timeout -> demo mode
  } finally {
    clearTimeout(timer);
  }
}

export const adminPost = (path: string, body?: unknown): Promise<boolean> =>
  tryAdminApi(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

export const adminPatch = (path: string, body: unknown): Promise<boolean> =>
  tryAdminApi(path, { method: 'PATCH', body: JSON.stringify(body) });

export const adminPut = (path: string, body: unknown): Promise<boolean> =>
  tryAdminApi(path, { method: 'PUT', body: JSON.stringify(body) });
