// Live driver location during an active trip (#39).
//
// Foreground only: the app sends its position about every 45 seconds while
// a trip it carries is paid, ready, out for delivery or returning, and only
// while the app is on screen. No background location (it slows store
// review and drains batteries). The farmer and the shop see the latest point.
// The permission prompt is only ever shown from a tap ("Share my location").
// expo-location is lazy-required so web and tests never load it at import.
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { DEMO_MODE, postDriverLocation, type Order } from '@rythulink/api';

export const LOCATION_INTERVAL_MS = 45_000;
const SHARE_STATES: readonly Order['state'][] = ['paid', 'ready', 'out_for_delivery', 'returning'];

export interface LocationModule {
  getForegroundPermissionsAsync: () => Promise<{ status: string }>;
  requestForegroundPermissionsAsync: () => Promise<{ status: string }>;
  getCurrentPositionAsync: (opts?: { accuracy?: number }) => Promise<{ coords: { latitude: number; longitude: number } }>;
  Accuracy?: { Balanced?: number };
}

function locationModule(): LocationModule | null {
  try { return require('expo-location') as LocationModule; } catch { return null; }
}

/** True when this trip's position should be shared (assigned, active trip). */
export function shouldShareLocation(order: Pick<Order, 'state' | 'driverName'>): boolean {
  return Boolean(order.driverName) && SHARE_STATES.includes(order.state);
}

/** Has the driver already allowed location? Never prompts. */
export async function locationAllowed(L: LocationModule | null = locationModule()): Promise<boolean> {
  if (!L) return false;
  try { return (await L.getForegroundPermissionsAsync()).status === 'granted'; } catch { return false; }
}

/** Ask for location (call only from a tap). */
export async function askLocation(L: LocationModule | null = locationModule()): Promise<boolean> {
  if (!L) return false;
  try { return (await L.requestForegroundPermissionsAsync()).status === 'granted'; } catch { return false; }
}

/** The phone's point for handover proof (#42), only if location is already
 *  allowed: never prompts, and gives up after `timeoutMs` so a slow GPS fix
 *  never holds up a delivery. */
export async function handoverPoint(
  L: LocationModule | null = locationModule(),
  timeoutMs = 4000,
): Promise<{ lat: number; lng: number } | null> {
  if (!L || !(await locationAllowed(L))) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const pos = await Promise.race([
      L.getCurrentPositionAsync({ accuracy: L.Accuracy?.Balanced }),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), timeoutMs); }),
    ]);
    if (!pos) return null;
    const { latitude, longitude } = pos.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || (latitude === 0 && longitude === 0)) return null;
    return { lat: latitude, lng: longitude };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Read the current point and send it for the trip. Returns true when sent. */
export async function sendTripLocation(
  orderId: string,
  L: LocationModule | null = locationModule(),
  post: (id: string, lat: number, lng: number) => Promise<boolean> = postDriverLocation,
): Promise<boolean> {
  if (!L) return false;
  try {
    const pos = await L.getCurrentPositionAsync({ accuracy: L.Accuracy?.Balanced });
    const { latitude, longitude } = pos.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
    return await post(orderId, latitude, longitude);
  } catch {
    return false;
  }
}

/**
 * While the trip is active and the app is in the foreground, send the
 * driver's position every LOCATION_INTERVAL_MS. Returns whether sharing is
 * on and a tap handler that asks for permission.
 */
export function useShareTripLocation(
  order: Order | undefined,
  ask: () => Promise<boolean> = askLocation,
) {
  const [allowed, setAllowed] = useState(false);
  const [asking, setAsking] = useState(false);
  const askingRef = useRef(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const active = !DEMO_MODE && !!order && shouldShareLocation(order);
  const orderId = order?.id;
  const sending = useRef(false);

  useEffect(() => {
    let alive = true;
    if (active) void locationAllowed().then((ok) => { if (alive) setAllowed(ok); });
    return () => { alive = false; };
  }, [active]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!active || !allowed || !foreground || !orderId) return undefined;
    const tick = () => {
      if (sending.current) return;
      sending.current = true;
      void sendTripLocation(orderId).finally(() => { sending.current = false; });
    };
    tick();
    const id = setInterval(tick, LOCATION_INTERVAL_MS);
    return () => clearInterval(id);
  }, [active, allowed, foreground, orderId]);

  // #699: the permission prompt is async; without an in-flight flag the
  // button looked tappable and repeat taps fired repeat prompts.
  const enable = async () => {
    if (askingRef.current) return;
    askingRef.current = true;
    setAsking(true);
    try {
      setAllowed(await ask());
    } finally {
      askingRef.current = false;
      setAsking(false);
    }
  };
  return { active, sharing: active && allowed, asking, enable };
}
