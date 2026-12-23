import {
  SURYAPET_CENTRE, directoryShopsByDistance, useDirectory, type ShopWithDistance,
} from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';

type T = (key: TranslationKey, vars?: Record<string, string | number>) => string;

/** True once the farmer set GPS or picked a village/mandal manually. */
export function hasLocation(session: { latitude: number | null; longitude: number | null }) {
  return session.latitude !== null && session.longitude !== null;
}

/** Farmer point for distance sorting; falls back to Suryapet town centre.
 *  Callers must show the location prompt when hasLocation() is false so
 *  the fallback is never silent. */
export function farmerPoint(session: { latitude: number | null; longitude: number | null }) {
  return session.latitude !== null && session.longitude !== null
    ? { lat: session.latitude, lng: session.longitude }
    : SURYAPET_CENTRE;
}

// Sorting 272 shops on every render is wasteful on low-cost phones; cache
// by rounded point and directory version (bundled list + live overlay, #16).
// Components that list shops also subscribe to useDirectory so they re-sort
// when a live refresh lands.
let cache: { key: string; source: unknown; shops: ShopWithDistance[] } | null = null;
export function nearbyRealShops(
  session: { latitude: number | null; longitude: number | null },
): ShopWithDistance[] {
  const p = farmerPoint(session);
  const key = `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;
  const source = useDirectory.getState().shops;
  if (cache?.key === key && cache.source === source) return cache.shops;
  const shops = directoryShopsByDistance(p.lat, p.lng, source);
  cache = { key, source, shops };
  return shops;
}

/**
 * True when the farmer point itself is approximate (#476): a manual
 * village pick stores mandal-centre coordinates (no village coordinates
 * exist) and no location falls back to Suryapet town centre. Only a GPS
 * fix is a real farmer point, so only GPS distances may read as exact.
 */
export function farmerPointIsApproximate(
  session: { locationSource: string | null },
): boolean {
  return session.locationSource !== 'gps';
}

/**
 * Honest distance label: exact pins show km; mandal-precision shops say
 * "in <Mandal> area · ~km" so an approximate point never looks precise.
 * The same rule applies to the farmer end (#476): when the farmer point
 * is a mandal centre / Suryapet fallback, even an exact-pin shop's
 * distance is approximate and must read "~km", never exact km.
 */
export function distanceLabel(
  t: T,
  shop: ShopWithDistance,
  approximateFarmerPoint = false,
): string {
  const dist = Number.isFinite(shop.distanceKm) ? Math.max(0, shop.distanceKm) : 0;
  const km = dist < 10 ? dist.toFixed(1) : String(Math.round(dist));
  if (shop.precision === 'mandal') return dist < 1
    ? t('inAreaOnly', { mandal: shop.mandal })
    : t('inArea', { mandal: shop.mandal, km });
  if (shop.precision === 'village' || approximateFarmerPoint) return t('approxKm', { km });
  return t('kmAway', { km });
}

/**
 * Place caption without repeats (#551): 27 bundled shops have
 * village == mandal, which used to read "Suryapet · Suryapet".
 */
export function shopPlaceLabel(shop: { village: string; mandal: string }): string {
  const village = shop.village.trim();
  const mandal = shop.mandal.trim();
  if (village && mandal && village !== mandal) return `${village} · ${mandal}`;
  return village || mandal;
}

/**
 * Place + distance caption, each name once (#551). Mandal-precision
 * distance already says "in {mandal} area", so the mandal is not
 * repeated before it; a distinct village still leads. Precision
 * honesty is unchanged — approximate shops never look precise.
 */
export function shopMetaLabel(
  t: T, shop: ShopWithDistance, approximateFarmerPoint = false,
): string {
  const distance = distanceLabel(t, shop, approximateFarmerPoint);
  if (shop.precision === 'mandal') {
    const village = shop.village.trim();
    return village && village !== shop.mandal.trim()
      ? `${village} · ${distance}` : distance;
  }
  const place = shopPlaceLabel(shop);
  return place ? `${place} · ${distance}` : distance;
}

export function locationLabel(
  t: T,
  session: { villageName: string; mandal: string; locationSource: string | null },
): string {
  if (session.villageName && session.mandal) return `${session.villageName}, ${session.mandal}`;
  if (session.mandal) return session.mandal;
  if (session.locationSource === 'gps') return t('currentLocation');
  return 'Suryapet';
}
