import {
  SURYAPET_CENTRE, shopsByDistance, type ShopWithDistance,
} from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';

type T = (key: TranslationKey, vars?: Record<string, string | number>) => string;

/** Farmer point for distance sorting; falls back to Suryapet town centre. */
export function farmerPoint(session: { latitude: number | null; longitude: number | null }) {
  return session.latitude !== null && session.longitude !== null
    ? { lat: session.latitude, lng: session.longitude }
    : SURYAPET_CENTRE;
}

export function nearbyRealShops(
  session: { latitude: number | null; longitude: number | null },
): ShopWithDistance[] {
  const p = farmerPoint(session);
  return shopsByDistance(p.lat, p.lng);
}

/**
 * Honest distance label: exact/village pins show km; mandal-precision shops
 * say "in <Mandal> area · ~km" so an approximate point never looks precise.
 */
export function distanceLabel(t: T, shop: ShopWithDistance): string {
  const km = shop.distanceKm < 10
    ? shop.distanceKm.toFixed(1) : String(Math.round(shop.distanceKm));
  if (shop.precision === 'mandal') return shop.distanceKm < 1
    ? t('inAreaOnly', { mandal: shop.mandal })
    : t('inArea', { mandal: shop.mandal, km });
  if (shop.precision === 'village') return t('approxKm', { km });
  return t('kmAway', { km });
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
