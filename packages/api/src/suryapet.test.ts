import {
  REAL_SHOPS, SURYAPET_MANDALS, SURYAPET_CENTRE,
  haversineKm, shopsByDistance, nearestMandal, compareShopsByDistance,
  type ShopWithDistance,
} from './suryapet';

describe('real Suryapet data', () => {
  it('has 272 shops and 23 mandals with villages', () => {
    expect(REAL_SHOPS).toHaveLength(272);
    expect(SURYAPET_MANDALS).toHaveLength(23);
    expect(SURYAPET_MANDALS.every((m) => m.villages.length > 0)).toBe(true);
    expect(new Set(REAL_SHOPS.map((s) => s.id)).size).toBe(272);
  });
  it('every shop has in-district coordinates and a precision label', () => {
    for (const s of REAL_SHOPS) {
      expect(s.lat).toBeGreaterThan(16.6); expect(s.lat).toBeLessThan(17.7);
      expect(s.lng).toBeGreaterThan(79.2); expect(s.lng).toBeLessThan(80.1);
      expect(['exact', 'village', 'mandal']).toContain(s.precision);
    }
  });
  it('sorts shops nearest-first from Suryapet town', () => {
    const sorted = shopsByDistance(SURYAPET_CENTRE.lat, SURYAPET_CENTRE.lng);
    expect(sorted[0]!.distanceKm).toBeLessThan(3);
    // Monotonic in 0.5km buckets: within a bucket an exact pin may sit
    // slightly farther than an approximate mandal-centre point.
    const bucket = (d: number) => Math.round(d * 2) / 2;
    for (let i = 1; i < sorted.length; i++) {
      expect(bucket(sorted[i]!.distanceKm))
        .toBeGreaterThanOrEqual(bucket(sorted[i - 1]!.distanceKm));
    }
  });
  it('tie-breaks exact > village > mandal, then distance, then name', () => {
    const mk = (name: string, precision: ShopWithDistance['precision'],
      distanceKm: number): ShopWithDistance => ({
      id: name, name, mandal: 'M', village: '', address: '', phone: '',
      lat: 0, lng: 0, precision, hours: '', distanceKm,
    });
    const sorted = [
      mk('Mandal B', 'mandal', 3.0), mk('Exact Far', 'exact', 3.2),
      mk('Village', 'village', 3.1), mk('Mandal A', 'mandal', 3.0),
      mk('Near Mandal', 'mandal', 1.0), mk('Far Exact', 'exact', 9.0),
    ].sort(compareShopsByDistance).map((s) => s.name);
    expect(sorted).toEqual([
      'Near Mandal', 'Exact Far', 'Village', 'Mandal A', 'Mandal B', 'Far Exact',
    ]);
  });
  it('haversine and nearest mandal are sane', () => {
    expect(haversineKm(17.14, 79.62, 17.14, 79.62)).toBe(0);
    expect(nearestMandal(16.99, 79.97).name).toBe('Kodad');
  });
});
