import { shopMetaLabel, shopPlaceLabel } from './location';
import type { ShopWithDistance } from '@rythulink/api';

const t = (key: string, vars?: Record<string, string | number>) => {
  const en: Record<string, string> = {
    inArea: 'in {mandal} area · ~{km} km',
    inAreaOnly: 'in {mandal} area',
    approxKm: '~{km} km away',
    kmAway: '{km} km away',
  };
  let s = en[key] ?? key;
  for (const [k, v] of Object.entries(vars ?? {})) s = s.replace(`{${k}}`, String(v));
  return s;
};

const shop = (over: Partial<ShopWithDistance>): ShopWithDistance => ({
  id: 'rl-1', name: 'Shop', mandal: 'Suryapet', village: '', address: '',
  phone: '', lat: 0, lng: 0, precision: 'exact', hours: '', distanceKm: 2,
  ...over,
} as ShopWithDistance);

describe('shop place/meta labels (#551)', () => {
  it('does not repeat village when it equals the mandal', () => {
    const s = shop({ village: 'Suryapet', mandal: 'Suryapet' });
    expect(shopPlaceLabel(s)).toBe('Suryapet');
    expect(shopMetaLabel(t as never, s)).toBe('Suryapet · 2.0 km away');
  });

  it('keeps a distinct village before the mandal', () => {
    const s = shop({ village: 'Pillalamarri', mandal: 'Suryapet', precision: 'village' });
    expect(shopPlaceLabel(s)).toBe('Pillalamarri · Suryapet');
    expect(shopMetaLabel(t as never, s)).toBe('Pillalamarri · Suryapet · ~2.0 km away');
  });

  it('mandal-precision: mandal appears once, inside the honest area label', () => {
    const s = shop({ village: '', mandal: 'Ananthagiri', precision: 'mandal', distanceKm: 12.4 });
    expect(shopMetaLabel(t as never, s)).toBe('in Ananthagiri area · ~12 km');
  });

  it('mandal-precision with a distinct village keeps the village once', () => {
    const s = shop({ village: 'Khanapuram', mandal: 'Ananthagiri', precision: 'mandal', distanceKm: 0.4 });
    expect(shopMetaLabel(t as never, s)).toBe('Khanapuram · in Ananthagiri area');
  });

  it('approximate farmer point keeps the ~ on exact-pin distance (#476)', () => {
    const s = shop({ village: 'Suryapet', mandal: 'Suryapet' });
    expect(shopMetaLabel(t as never, s, true)).toBe('Suryapet · ~2.0 km away');
  });

  it('empty village and mandal fall back to distance only', () => {
    const s = shop({ village: '', mandal: '' });
    expect(shopPlaceLabel(s)).toBe('');
    expect(shopMetaLabel(t as never, s)).toBe('2.0 km away');
  });
});
