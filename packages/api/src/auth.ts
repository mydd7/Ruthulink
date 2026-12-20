// Phone+password and Google auth against the live backend.
// In DEMO_MODE the password flow is simulated locally so previews work
// keyless; Google always needs real client IDs + backend verification.
import { api, DEMO_MODE, setToken } from './client';
import type { Role } from './types';

declare const process: { env?: Record<string, string | undefined> } | undefined;
const env = (k: string) => (typeof process !== 'undefined' ? process.env?.[k] : undefined);

export const GOOGLE_WEB_CLIENT_ID = env('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID') || '475172629489-tooh242f106stlde8lrurdb5ip12hjfu.apps.googleusercontent.com';
export const GOOGLE_IOS_CLIENT_ID = env('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID') || '475172629489-5b44keq5g06dbhrhb52kmj4hemo04p3e.apps.googleusercontent.com';
export const GOOGLE_ANDROID_CLIENT_ID = env('EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID') || '';
export const googleConfigured = Boolean(
  GOOGLE_WEB_CLIENT_ID || GOOGLE_IOS_CLIENT_ID || GOOGLE_ANDROID_CLIENT_ID);

export interface AuthUser {
  id: string; phone: string | null; email: string | null;
  role: Role; name: string; village_id?: string | null; villageId?: string | null;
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
