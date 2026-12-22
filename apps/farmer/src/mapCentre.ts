/**
 * All-shops map viewport (#538). The map takes the farmer point as
 * `initialRegion`, which react-native-maps ignores after mount — so a
 * GPS fix or village pick made while the map is mounted (location banner
 * on the shops screen, or the picker pushed over it) re-sorts the pins
 * nearest-first but leaves the viewport on the old fallback centre, with
 * the new nearest pins possibly off-screen. The native map recentres
 * when this returns true.
 *
 * Threshold is ~1 km (0.01°): a town/mandal change always clears it,
 * while re-renders and GPS jitter never yank a panned/zoomed map back.
 */
export interface MapCentre { lat: number; lng: number }

const MATERIAL_MOVE_DEG = 0.01;

export function shouldRecentreMap(prev: MapCentre, next: MapCentre): boolean {
  if (![prev.lat, prev.lng, next.lat, next.lng].every(Number.isFinite)) return false;
  return Math.abs(next.lat - prev.lat) > MATERIAL_MOVE_DEG
    || Math.abs(next.lng - prev.lng) > MATERIAL_MOVE_DEG;
}
