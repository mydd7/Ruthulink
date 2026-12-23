import { create } from 'zustand';
import { setToken } from './client';
import type { Role } from './types';

export type LocationSource = 'gps' | 'manual';
export interface Session {
  phone: string; email: string; name: string; villageId: string; role: Role | null; loggedIn: boolean; isGuest: boolean;
  /** Mobile a Google-only farmer gave for delivery calls (#269); '' if none. Not a login. */
  contactPhone: string;
  district: string; mandal: string; villageName: string;
  latitude: number | null; longitude: number | null;
  locationSource: LocationSource | null;
  set: (p: Partial<Session>) => void; logout: () => void;
}
export const useSession = create<Session>((set) => ({
  // villageId '' = unknown. (Was demo 'v1', which the live backend rejects
  // as a foreign key when sent on order creation.)
  phone: '', email: '', name: '', villageId: '', role: null, loggedIn: false, isGuest: true,
  contactPhone: '',
  district: 'Suryapet', mandal: '', villageName: '',
  latitude: null, longitude: null, locationSource: null,
  set: (p) => set(p.loggedIn === undefined ? p : { ...p, isGuest: !p.loggedIn }),
  logout: () => {
    // Clear the bearer token too — otherwise later API calls keep acting as
    // the previous user. Location is kept (guest browsing stays local);
    // the farmer cart lives in its own store and is preserved on purpose.
    setToken(null);
    set({ loggedIn: false, isGuest: true, phone: '', email: '', name: '', role: null, contactPhone: '' });
  },
}));
export const MOCK_OTP = '123456';
export interface SupportContact {
  phone: string | null;
  officer: string | null;
  email: string | null;
}
/**
 * The one place the public support contact lives (#628, real values #4).
 * null = not configured yet: every app hides the call/email actions and
 * shows the localised "being set up" copy instead of a fake contact.
 * When Sathish supplies the real monitored email/phone/officer under #4,
 * fill them in HERE only — no screen changes needed. Never put a demo or
 * invented contact here: a Play/release build must not show one, and Play
 * submission stays blocked until #4 supplies the real contact.
 */
export const SUPPORT: SupportContact = { phone: null, officer: null, email: null };
/** True when at least one support channel is configured (blank = unset). */
export function hasSupportContact(support: SupportContact = SUPPORT): boolean {
  return Boolean(support.phone?.trim() || support.email?.trim() || support.officer?.trim());
}
export const APP_VERSION = '1.0.0';
/** Forced-update check: compare against backend /app/version min_version.
 *  `current` is the calling app's own version (expo-constants); APP_VERSION
 *  is only the fallback when the app config has no version. */
export function updateRequired(minVersion: string, current = APP_VERSION): boolean {
  if (!minVersion || typeof minVersion !== 'string') return false;
  const a = minVersion.split('.').map(Number); const b = current.split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; }
  return false;
}
