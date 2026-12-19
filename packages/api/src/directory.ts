// Live shop directory over the bundled Suryapet list (#16).
//
// The farmer app ships 272 real shops in suryapet.ts so nearest-first works
// offline from the first launch. Claims, exact GPS pins, phones and hours
// then change on the backend; this overlay carries only what differs, so it
// is small enough to persist, and the bundled list stays the fallback.
// Sorting and labels are unchanged (compareShopsByDistance).
import { create } from 'zustand';
import type { Shop } from './types';
import { fetchDirectoryShops } from './client';
import {
  REAL_SHOPS, compareShopsByDistance, haversineKm,
  type LocationPrecision, type RealShop, type ShopWithDistance,
} from './suryapet';

export interface DirectoryOverlay {
  /** ms since epoch of the live fetch this came from. */
  fetchedAt: number;
  /** Bundled shops whose details changed on the server (full new record). */
  changed: RealShop[];
  /** Shops the server has that the bundle doesn't (registered later). */
  added: RealShop[];
  /** Bundled ids the server no longer lists (e.g. suspended). Only set when
   *  the live list was complete, so a partial response never hides shops. */
  removed: string[];
}

const PRECISIONS: LocationPrecision[] = ['exact', 'village', 'mandal'];
const validPoint = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)
  && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** Merge one live row into a bundled record; empty live fields keep the bundle. */
function mergeShop(base: RealShop, live: Shop): RealShop {
  const precision = PRECISIONS.includes(live.locationPrecision as LocationPrecision)
    ? live.locationPrecision as LocationPrecision : base.precision;
  const point = validPoint(live.lat, live.lng);
  return {
    ...base,
    name: live.name && live.name !== 'Shop' ? live.name : base.name,
    mandal: live.mandal || base.mandal,
    address: live.address || base.address,
    phone: live.phone || base.phone,
    hours: live.openingHours || base.hours,
    lat: point ? live.lat : base.lat,
    lng: point ? live.lng : base.lng,
    precision: point ? precision : base.precision,
  };
}

const sameShop = (a: RealShop, b: RealShop) =>
  a.name === b.name && a.mandal === b.mandal && a.address === b.address && a.phone === b.phone
  && a.hours === b.hours && a.lat === b.lat && a.lng === b.lng && a.precision === b.precision;

/**
 * Compare the live directory with the bundle. `complete` = the response was
 * the whole directory (fewer rows than the limit asked for).
 */
export function buildDirectoryOverlay(
  live: Shop[], complete: boolean, now = Date.now(), bundled: RealShop[] = REAL_SHOPS,
): DirectoryOverlay {
  const byId = new Map(bundled.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const changed: RealShop[] = []; const added: RealShop[] = [];
  for (const row of live) {
    seen.add(row.id);
    const base = byId.get(row.id);
    if (base) {
      const merged = mergeShop(base, row);
      if (!sameShop(base, merged)) changed.push(merged);
    } else if (validPoint(row.lat, row.lng) && row.name) {
      const precision = PRECISIONS.includes(row.locationPrecision as LocationPrecision)
        ? row.locationPrecision as LocationPrecision : 'mandal';
      added.push({
        id: row.id, name: row.name, mandal: row.mandal || row.villageName || '',
        village: row.villageName || row.mandal || '', address: row.address || '',
        phone: row.phone || '', lat: row.lat, lng: row.lng, precision, hours: row.openingHours || '',
      });
    }
  }
  const removed = complete && live.length > 0
    ? bundled.filter((s) => !seen.has(s.id)).map((s) => s.id) : [];
  return { fetchedAt: now, changed, added, removed };
}

export function applyDirectoryOverlay(
  overlay: DirectoryOverlay | null, bundled: RealShop[] = REAL_SHOPS,
): RealShop[] {
  if (!overlay) return bundled;
  const changed = new Map(overlay.changed.map((s) => [s.id, s]));
  const removed = new Set(overlay.removed);
  return [
    ...bundled.filter((s) => !removed.has(s.id)).map((s) => changed.get(s.id) ?? s),
    ...overlay.added.filter((s) => !removed.has(s.id)),
  ];
}

/** Reject anything that isn't a well-formed overlay (persisted data is untrusted). */
export function parseDirectoryOverlay(raw: unknown): DirectoryOverlay | null {
  const o = raw as Partial<DirectoryOverlay> | null;
  if (!o || typeof o !== 'object' || !Number.isFinite(o.fetchedAt)
    || !Array.isArray(o.changed) || !Array.isArray(o.added) || !Array.isArray(o.removed)) return null;
  const okShop = (s: unknown): s is RealShop => {
    const r = s as RealShop;
    return !!r && typeof r.id === 'string' && typeof r.name === 'string'
      && validPoint(Number(r.lat), Number(r.lng)) && PRECISIONS.includes(r.precision);
  };
  return {
    fetchedAt: Number(o.fetchedAt),
    changed: o.changed.filter(okShop), added: o.added.filter(okShop),
    removed: o.removed.filter((x): x is string => typeof x === 'string'),
  };
}

interface DirectoryState { overlay: DirectoryOverlay | null; shops: RealShop[] }
/** Current directory (bundle + live overlay). Components subscribe to re-sort. */
export const useDirectory = create<DirectoryState>(() => ({ overlay: null, shops: REAL_SHOPS }));

export function setDirectoryOverlay(overlay: DirectoryOverlay | null): void {
  // Never let an older cached overlay replace a newer live one.
  const cur = useDirectory.getState().overlay;
  if (overlay && cur && overlay.fetchedAt < cur.fetchedAt) return;
  useDirectory.setState({ overlay, shops: applyDirectoryOverlay(overlay) });
}

export function directoryShopsByDistance(
  lat: number, lng: number, shops: RealShop[] = useDirectory.getState().shops,
): ShopWithDistance[] {
  return shops
    .map((s) => ({ ...s, distanceKm: haversineKm(lat, lng, s.lat, s.lng) }))
    .sort(compareShopsByDistance);
}

/** Rows asked for by fetchDirectoryShops; fewer back = the whole directory. */
export const DIRECTORY_LIMIT = 500;

/** Fetch the live directory, update the overlay, return the live rows
 *  (callers still use them for claimed/approved status). */
export async function refreshDirectory(): Promise<Shop[]> {
  const shops = await fetchDirectoryShops();
  setDirectoryOverlay(buildDirectoryOverlay(shops, shops.length < DIRECTORY_LIMIT));
  return shops;
}
