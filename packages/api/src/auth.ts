// Phone+password and Google auth against the live backend.
// In DEMO_MODE the password flow is simulated locally so previews work
// keyless; Google always needs real client IDs + backend verification.
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, DEMO_MODE, getToken, isNetworkError, setToken } from './client';
import type { Role } from './types';

// Google client IDs are per app (app.json extra.googleClientIds, read by
// @rythulink/ui useGoogleConfig): iOS/Android clients are bundle-specific.

export interface AuthUser {
  id: string; phone: string | null; email: string | null;
  role: Role; name: string; village_id?: string | null; villageId?: string | null;
  /** Google account linked (POST /me/google) and password set (#264/#265). */
  google_linked?: boolean; has_password?: boolean;
  /** Delivery contact mobile for Google-only farmers (#269). */
  contact_phone?: string | null; contactPhone?: string | null;
}
export interface AuthResult { access_token: string; token_type: string; user: AuthUser }

function demoResult(phone: string, name: string, role: Role): AuthResult {
  return {
    access_token: 'demo-token', token_type: 'bearer',
    user: { id: `demo-${phone}`, phone, email: null, role, name },
  };
}

export async function registerWithPassword(
  name: string, phone: string, password: string, role: Role = 'farmer',
): Promise<AuthResult> {
  if (DEMO_MODE) return demoResult(phone, name, role);
  const r = await api<AuthResult>('/auth/register', {
    method: 'POST', body: JSON.stringify({ name, phone, password, role }),
  });
  setToken(r.access_token);
  return r;
}

export async function loginWithPassword(
  phone: string, password: string, role: Role = 'farmer',
): Promise<AuthResult> {
  if (DEMO_MODE) return demoResult(phone, '', role);
  const r = await api<AuthResult>('/auth/login', {
    method: 'POST', body: JSON.stringify({ phone, password, role }),
  });
  setToken(r.access_token);
  return r;
}

/**
 * Set a new password with the one-time code support issued (#36; backend
 * POST /auth/password/reset, interim while SMS is parked). Logs the user in
 * like a normal login. Every failure is a 400 (wrong/expired/used code).
 */
export async function resetPasswordWithCode(
  phone: string, code: string, newPassword: string, role: Role = 'farmer',
): Promise<AuthResult> {
  if (DEMO_MODE) return demoResult(phone, '', role);
  const r = await api<AuthResult>('/auth/password/reset', {
    method: 'POST',
    body: JSON.stringify({ phone, role, code: code.replace(/\s/g, ''), new_password: newPassword }),
  });
  setToken(r.access_token);
  return r;
}

/** 8 digits, spaces allowed (people read codes out in groups). */
export const isValidResetCode = (code: string) => /^\d{8}$/.test(code.replace(/\s/g, ''));

export async function loginWithGoogle(idToken: string, role: Role = 'farmer'): Promise<AuthResult> {
  const r = await api<AuthResult>('/auth/google', {
    method: 'POST', body: JSON.stringify({ id_token: idToken, role }),
  });
  setToken(r.access_token);
  return r;
}

/** Signed-in account (GET /me). */
export const fetchMe = () => api<AuthUser>('/me');

/** Link a Google account to the signed-in account (#264). */
export const linkGoogle = (idToken: string) =>
  api<{ linked: boolean; user: AuthUser }>('/me/google', {
    method: 'POST', body: JSON.stringify({ id_token: idToken }),
  });

/** Unlink Google; the backend refuses (409) when no password is set. */
export const unlinkGoogle = () =>
  api<{ linked: boolean; user: AuthUser }>('/me/google', { method: 'DELETE' });

/** i18n keys for Google link / sign-in failures. */
export type GoogleErrorKey = 'googleLinkTaken' | 'googleNotConfigured' | 'networkError' | 'googleFailed';
export function googleErrorKey(e: unknown): GoogleErrorKey {
  if (isNetworkError(e)) return 'networkError';
  if (e instanceof ApiError) {
    if (e.status === 409) return 'googleLinkTaken';
    if (e.status === 503) return 'googleNotConfigured';
    if (e.status >= 500) return 'networkError';
  }
  return 'googleFailed';
}

/**
 * State for the Profile "Link Google" section: loads /me once when signed
 * in, then link(idToken) / unlink(). `linked` is null while unknown (guest,
 * demo, or /me not loaded) so the section stays hidden. Errors and notices
 * are i18n keys.
 */
export function useGoogleLink(loggedIn: boolean) {
  const [linked, setLinked] = useState<boolean | null>(null);
  const [canUnlink, setCanUnlink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<GoogleErrorKey | ''>('');
  const [notice, setNotice] = useState<'googleLinkDone' | 'googleUnlinkDone' | ''>('');
  const apply = (u: AuthUser) => { setLinked(Boolean(u.google_linked)); setCanUnlink(Boolean(u.has_password)); };

  useEffect(() => {
    if (!loggedIn || DEMO_MODE || !getToken()) { setLinked(null); return; }
    let live = true;
    fetchMe().then((u) => { if (live) apply(u); }).catch(() => { if (live) setLinked(null); });
    return () => { live = false; };
  }, [loggedIn]);

  const run = useCallback(async (call: () => Promise<{ user: AuthUser }>, done: 'googleLinkDone' | 'googleUnlinkDone') => {
    setBusy(true); setError(''); setNotice('');
    try { apply((await call()).user); setNotice(done); }
    catch (e) {
      const key = googleErrorKey(e);
      // A 409 on unlink means "no password", not "used elsewhere".
      setError(done === 'googleUnlinkDone' && key === 'googleLinkTaken' ? 'googleFailed' : key);
    }
    finally { setBusy(false); }
  }, []);

  return {
    linked, canUnlink, busy, error, notice,
    link: (idToken: string) => run(() => linkGoogle(idToken), 'googleLinkDone'),
    unlink: () => run(unlinkGoogle, 'googleUnlinkDone'),
    fail: () => { setNotice(''); setError('googleFailed'); },
  };
}
