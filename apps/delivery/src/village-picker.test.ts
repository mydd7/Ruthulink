import { filterVillages, villagePage, VILLAGE_PAGE_SIZE } from './village-picker';

const villages = Array.from({ length: 20 }, (_, i) => ({
  id: `v${i}`,
  name: `Village ${i}`,
  nameTe: `ఊరు ${i}`,
  mandal: i < 15 ? 'Suryapet' : 'Kodad',
  lat: 0,
  lng: 0,
}));

describe('delivery register village picker (#398)', () => {
  it('matches name, Telugu name and mandal case-insensitively, unchanged', () => {
    expect(filterVillages(villages, '  suryapet ')).toHaveLength(15);
    expect(filterVillages(villages, 'ఊరు 3')).toHaveLength(1);
    expect(filterVillages(villages, '')).toHaveLength(20);
    expect(filterVillages(villages, 'no-such-place')).toHaveLength(0);
  });

  it('pages matches instead of silently capping at the first page', () => {
    const matches = filterVillages(villages, 'Suryapet');
    const first = villagePage(matches, 1);
    expect(first.shown).toHaveLength(VILLAGE_PAGE_SIZE);
    expect(first.remaining).toBe(15 - VILLAGE_PAGE_SIZE);
    const second = villagePage(matches, 2);
    expect(second.shown).toHaveLength(15);
    expect(second.remaining).toBe(0);
    // The 9th match — previously unreachable — is now revealable.
    expect(second.shown.map((v) => v.id)).toContain('v8');
  });

  it('clamps page count so a stale page never hides matches', () => {
    expect(villagePage(villages, 0).shown).toHaveLength(VILLAGE_PAGE_SIZE);
    expect(villagePage([], 3)).toEqual({ shown: [], remaining: 0 });
  });
});
