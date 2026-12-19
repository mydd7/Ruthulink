// Where the driver is, for the farmer and shop screens (#39).
// The server sends the assigned driver's latest point during an active trip
// (order.driverLocation). This turns it into a distance and a rough arrival
// estimate. Pure, so it is unit-testable.
import type { Order } from './types';
import { haversineKm } from './suryapet';

/** Rough village-road speed for the estimate (km/h). */
export const ETA_SPEED_KMH = 25;
/** Older points are shown as "last seen", without an estimate. */
export const STALE_AFTER_MIN = 10;

export interface DriverTracking {
  /** 'shop' while the driver heads to the shop (or returns bags to it), 'farmer' once the bags are on board. */
  heading: 'shop' | 'farmer';
  lat: number; lng: number;
  /** Minutes since the point was sent (0 when unknown). */
  ageMin: number;
  stale: boolean;
  /** Straight-line km to the destination, when the destination is known. */
  km: number | null;
  /** Estimated minutes at ETA_SPEED_KMH (at least 1), null when stale or no destination. */
  etaMin: number | null;
}

export function driverTracking(order: Order, now = Date.now()): DriverTracking | null {
  const p = order.driverLocation;
  if (!p) return null;
  let heading: DriverTracking['heading'];
  // 'returning' = bags going back to the shop after a failed delivery.
  if (order.state === 'paid' || order.state === 'ready' || order.state === 'returning') heading = 'shop';
  else if (order.state === 'out_for_delivery') heading = 'farmer';
  else return null;
  const sent = p.at ? new Date(p.at).getTime() : NaN;
  const ageMin = Number.isFinite(sent) ? Math.max(0, Math.floor((now - sent) / 60_000)) : 0;
  const stale = Number.isFinite(sent) ? ageMin >= STALE_AFTER_MIN : true;
  const destLat = heading === 'shop' ? order.shopLat : order.dropLat;
  const destLng = heading === 'shop' ? order.shopLng : order.dropLng;
  const km = destLat !== undefined && destLng !== undefined ? haversineKm(p.lat, p.lng, destLat, destLng) : null;
  const etaMin = km !== null && !stale ? Math.max(1, Math.round((km / ETA_SPEED_KMH) * 60)) : null;
  return { heading, lat: p.lat, lng: p.lng, ageMin, stale, km, etaMin };
}

/** Google Maps link that drops a pin on the driver's point. */
export function driverMapsUrl(t: Pick<DriverTracking, 'lat' | 'lng'>): string {
  return `https://www.google.com/maps/search/?api=1&query=${t.lat},${t.lng}`;
}
