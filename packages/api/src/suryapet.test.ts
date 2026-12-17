import {
  REAL_SHOPS, SURYAPET_MANDALS, SURYAPET_CENTRE,
  haversineKm, shopsByDistance, nearestMandal,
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
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]!.distanceKm).toBeGreaterThanOrEqual(sorted[i - 1]!.distanceKm);
    }
  });
  it('haversine and nearest mandal are sane', () => {
    expect(haversineKm(17.14, 79.62, 17.14, 79.62)).toBe(0);
    expect(nearestMandal(16.99, 79.97).name).toBe('Kodad');
  });
});
