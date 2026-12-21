import { useState } from 'react';
import * as Location from 'expo-location';
import { nearestMandal, useSession } from '@rythulink/api';
import { useT } from '@rythulink/i18n';

/**
 * One GPS flow shared by the location picker and the "nearest shops"
 * banner: permission with a plain reason (shown by the caller), balanced
 * accuracy with a 15s timeout + last-known fallback (getCurrentPosition
 * can hang indoors), then session coords drive nearest-first sorting.
 */
export function useGps(onDone?: () => void) {
  const { t } = useT();
  const session = useSession();
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const useGps = async () => {
    setGpsError('');
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') { setGpsError(t('gpsDenied')); return; }
      const pos = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('gps-timeout')), 15_000)),
      ]).catch(async () => {
        const last = await Location.getLastKnownPositionAsync().catch(() => null);
        if (!last) throw new Error('gps-unavailable');
        return last;
      });
      const { latitude, longitude } = pos.coords;
      const near = nearestMandal(latitude, longitude);
      let villageName = '';
      try {
        const places = await Location.reverseGeocodeAsync({ latitude, longitude });
        villageName = places[0]?.city ?? places[0]?.subregion ?? '';
      } catch { /* label is optional; exact coords are what matter */ }
      session.set({
        district: 'Suryapet', mandal: near.name, villageName,
        // Exact coords, unknown village: clear any earlier pick's ID so
        // checkout never charges/assigns the old village (#420).
        villageId: '',
        latitude, longitude, locationSource: 'gps',
      });
      onDone?.();
    } catch {
      setGpsError(t('gpsFailed'));
    } finally {
      setLocating(false);
    }
  };

  return { locating, gpsError, locate: useGps };
}
