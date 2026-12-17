import { create } from 'zustand';
import type { Role } from './types';

export type LocationSource = 'gps' | 'manual';
interface Session {
  phone: string; email: string; name: string; villageId: string; role: Role | null; loggedIn: boolean; isGuest: boolean;
  district: string; mandal: string; villageName: string;
  latitude: number | null; longitude: number | null;
  locationSource: LocationSource | null;
  set: (p: Partial<Session>) => void; logout: () => void;
}
export const useSession = create<Session>((set) => ({
  phone: '', email: '', name: '', villageId: 'v1', role: null, loggedIn: false, isGuest: true,
  district: 'Suryapet', mandal: '', villageName: '',
  latitude: null, longitude: null, locationSource: null,
  set: (p) => set(p.loggedIn === undefined ? p : { ...p, isGuest: !p.loggedIn }),
  logout: () => set({ loggedIn: false, isGuest: true, phone: '', email: '', name: '' }),
}));
export const MOCK_OTP = '123456';
export const SUPPORT = { phone: '9000000099', officer: 'Demo Grievance Officer', email: 'support@rythulink.example' };
export const APP_VERSION = '1.0.0';
/** Forced-update check: compare against backend /app/version min_version. */
export function updateRequired(minVersion: string, current = APP_VERSION): boolean {
  const a = minVersion.split('.').map(Number); const b = current.split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; }
  return false;
}
