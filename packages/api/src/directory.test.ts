import {
  applyDirectoryOverlay, buildDirectoryOverlay, directoryShopsByDistance,
  parseDirectoryOverlay, setDirectoryOverlay, useDirectory,
} from './directory';
import type { RealShop } from './suryapet';
import type { Shop } from './types';

const bundled: RealShop[] = [
  { id: 'rl-1', name: 'Alpha Traders', mandal: 'Penpahad', village: 'Penpahad', address: 'Main Rd',
    phone: '', lat: 17.0, lng: 79.6, precision: 'mandal', hours: '8 AM – 8 PM' },
  { id: 'rl-2', name: 'Beta Agro', mandal: 'Suryapet', village: 'Suryapet', address: 'Bazar',
    phone: '+919000000001', lat: 17.14, lng: 79.62, precision: 'exact', hours: '' },
];

function live(over: Partial<Shop> & { id: string }): Shop {
  return {
    name: 'Shop', villageId: '', villageName: '', authorisationNo: '', authorisationExpiry: '',
    upiId: '', phone: '', openingHours: '', isOpen: false, approved: false, lat: 0, lng: 0,
    claimed: false, ...over,
  } as Shop;
}

describe('directory overlay (#16)', () => {
  it('carries only changed bundled shops: exact pin, phone, hours', () => {
    const o = buildDirectoryOverlay([
      live({ id: 'rl-1', name: 'Alpha Traders', lat: 17.01, lng: 79.61, locationPrecision: 'exact',
        phone: '+919000000002', openingHours: '7 AM – 9 PM' }),
      live({ id: 'rl-2', name: 'Beta Agro', lat: 17.14, lng: 79.62, locationPrecision: 'exact',
        phone: '+919000000001', mandal: 'Suryapet', address: 'Bazar' }),
    ], true, 1000, bundled);
    expect(o.changed).toHaveLength(1);
    expect(o.changed[0]).toMatchObject({ id: 'rl-1', lat: 17.01, precision: 'exact',
      phone: '+919000000002', hours: '7 AM – 9 PM', village: 'Penpahad' });
    expect(o.added).toEqual([]);
    expect(o.removed).toEqual([]);
  });

  it('keeps the bundle when live fields are empty or the point is missing', () => {
    const o = buildDirectoryOverlay([live({ id: 'rl-1', lat: 0, lng: 0, locationPrecision: 'exact' })],
      false, 1000, bundled);
    expect(o.changed).toEqual([]); // name 'Shop' placeholder, no point: nothing to change
  });

  it('adds shops the bundle lacks only with a real point and name', () => {
    const o = buildDirectoryOverlay([
      live({ id: 'new-1', name: 'Gamma Seeds', lat: 17.2, lng: 79.7, villageName: 'Chivemla', locationPrecision: 'village' }),
      live({ id: 'new-2', name: 'No Pin', lat: 0, lng: 0 }),
    ], false, 1000, bundled);
    expect(o.added.map((s) => s.id)).toEqual(['new-1']);
    expect(o.added[0]).toMatchObject({ precision: 'village', village: 'Chivemla' });
  });

  it('removes bundled shops only when the live list was complete', () => {
    const rows = [live({ id: 'rl-2', name: 'Beta Agro', lat: 17.14, lng: 79.62 })];
    expect(buildDirectoryOverlay(rows, true, 1, bundled).removed).toEqual(['rl-1']);
    expect(buildDirectoryOverlay(rows, false, 1, bundled).removed).toEqual([]);
    expect(buildDirectoryOverlay([], true, 1, bundled).removed).toEqual([]); // empty = suspect
  });

  it('applies changes, removals and additions; null overlay = bundle', () => {
    expect(applyDirectoryOverlay(null, bundled)).toBe(bundled);
    const merged = applyDirectoryOverlay({
      fetchedAt: 1, removed: ['rl-2'],
      changed: [{ ...bundled[0]!, phone: '+919000000009' }],
      added: [{ ...bundled[1]!, id: 'new-1' }],
    }, bundled);
    expect(merged.map((s) => s.id)).toEqual(['rl-1', 'new-1']);
    expect(merged[0]!.phone).toBe('+919000000009');
  });

  it('sorts nearest first with the existing rules', () => {
    const sorted = directoryShopsByDistance(17.14, 79.62, bundled);
    expect(sorted.map((s) => s.id)).toEqual(['rl-2', 'rl-1']);
  });

  it('rejects malformed cached overlays and drops bad entries', () => {
    expect(parseDirectoryOverlay(null)).toBeNull();
    expect(parseDirectoryOverlay({ fetchedAt: 'x', changed: [], added: [], removed: [] })).toBeNull();
    const o = parseDirectoryOverlay({ fetchedAt: 5, removed: ['a', 3],
      changed: [bundled[0], { id: 'bad', name: 'x', lat: 0, lng: 0, precision: 'exact' }], added: [] });
    expect(o?.changed.map((s) => s.id)).toEqual(['rl-1']);
    expect(o?.removed).toEqual(['a']);
  });

  it('an older cached overlay never replaces a newer live one', () => {
    setDirectoryOverlay({ fetchedAt: 200, changed: [], added: [], removed: [] });
    setDirectoryOverlay({ fetchedAt: 100, changed: [], added: [], removed: ['rl-1'] });
    expect(useDirectory.getState().overlay?.fetchedAt).toBe(200);
    setDirectoryOverlay(null);
    expect(useDirectory.getState().overlay).toBeNull();
  });
});
