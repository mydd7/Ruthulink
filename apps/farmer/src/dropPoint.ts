// Delivery drop point at checkout (#40). Village addresses are vague, so the
// farmer can set the exact drop point from their phone's location and add a
// landmark. The server keeps the pin (drop_lat/drop_lng) and the driver's
// navigation goes to it. Pure helpers; the GPS read lives in useDropPoint.
import { useState } from 'react';

export interface DropPoint { lat: number; lng: number }

/** A usable point: finite, on Earth, and not the 0,0 "no fix" value. */
export function validDropPoint(p: { lat: number; lng: number } | null | undefined): p is DropPoint {
  if (!p) return false;
  const { lat, lng } = p;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  return !(lat === 0 && lng === 0);
}

/** Address text sent with the order: the address, then the landmark, joined by " · ". */
export function orderAddress(address: string, landmark: string): string {
  return [address.trim(), landmark.trim()].filter(Boolean).join(' · ').slice(0, 500);
}

/** Extra order fields for the drop point; nothing when it isn't set. */
export function dropPointFields(p: DropPoint | null): { drop_lat?: number; drop_lng?: number } {
  if (!validDropPoint(p)) return {};
  return { drop_lat: Number(p.lat.toFixed(6)), drop_lng: Number(p.lng.toFixed(6)) };
}

interface LocationModule {
  requestForegroundPermissionsAsync: () => Promise<{ status: string }>;
  getCurrentPositionAsync: (opts?: { accuracy?: number }) => Promise<{ coords: { latitude: number; longitude: number } }>;
  getLastKnownPositionAsync?: () => Promise<{ coords: { latitude: number; longitude: number } } | null>;
  Accuracy?: { High?: number };
}

/** Read the phone's location for the drop point. Call only from a tap. */
export async function readDropPoint(L: LocationModule | null, timeoutMs = 15_000): Promise<DropPoint | 'denied' | null> {
  if (!L) return null;
  try {
    const perm = await L.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return 'denied';
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pos = await Promise.race([
      L.getCurrentPositionAsync({ accuracy: L.Accuracy?.High }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), timeoutMs); }),
    ])
      .catch(async () => (L.getLastKnownPositionAsync ? L.getLastKnownPositionAsync() : null))
      .finally(() => { if (timer) clearTimeout(timer); });
    if (!pos) return null;
    const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    return validDropPoint(p) ? p : null;
  } catch {
    return null;
  }
}

function locationModule(): LocationModule | null {
  try { return require('expo-location') as LocationModule; } catch { return null; }
}

export function useDropPoint() {
  const [point, setPoint] = useState<DropPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<'denied' | 'failed' | ''>('');
  const locate = async () => {
    if (locating) return;
    setLocating(true); setError('');
    const res = await readDropPoint(locationModule());
    setLocating(false);
    if (res === 'denied') setError('denied');
    else if (!res) setError('failed');
    else setPoint(res);
  };
  return { point, locating, error, locate, clear: () => setPoint(null) };
}
