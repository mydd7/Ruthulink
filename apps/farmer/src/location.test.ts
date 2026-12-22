import type { ShopWithDistance } from '@rythulink/api';
import { distanceLabel, farmerPointIsApproximate } from './location';

// Issue #476: a manual village pick stores mandal-centre coordinates and
// no location falls back to Suryapet town centre, so distances from that
// farmer point are approximate and must not read as exact km.
const t = (key: string, vars?: Record<string, string | number>) =>
  vars ? `${key}:${Object.values(vars).join('/')}` : key;

const shop = (precision: ShopWithDistance['precision'], distanceKm = 2.34) =>
  ({ precision, distanceKm, mandal: 'Kodad' }) as ShopWithDistance;

describe('farmer point precision (#476)', () => {
  it('manual village pick (mandal centre) is approximate', () => {
    expect(farmerPointIsApproximate({ locationSource: 'manual' })).toBe(true);
  });

  it('no location (Suryapet fallback) is approximate', () => {
    expect(farmerPointIsApproximate({ locationSource: null })).toBe(true);
  });

  it('GPS location is not approximate', () => {
    expect(farmerPointIsApproximate({ locationSource: 'gps' })).toBe(false);
  });
});

describe('distanceLabel (#476)', () => {
  it('exact shop + approximate farmer point reads approximate, not exact', () => {
    expect(distanceLabel(t as never, shop('exact'), true)).toBe('approxKm:2.3');
  });

  it('exact shop + GPS farmer point keeps the precise label', () => {
    expect(distanceLabel(t as never, shop('exact'), false)).toBe('kmAway:2.3');
    expect(distanceLabel(t as never, shop('exact'))).toBe('kmAway:2.3');
  });

  it('village-pin shop stays approximate either way', () => {
    expect(distanceLabel(t as never, shop('village'), false)).toBe('approxKm:2.3');
    expect(distanceLabel(t as never, shop('village'), true)).toBe('approxKm:2.3');
  });

  it('mandal-precision shop keeps the in-area wording', () => {
    expect(distanceLabel(t as never, shop('mandal', 0.4), true)).toBe('inAreaOnly:Kodad');
    expect(distanceLabel(t as never, shop('mandal', 12), true)).toBe('inArea:Kodad/12');
  });
});
