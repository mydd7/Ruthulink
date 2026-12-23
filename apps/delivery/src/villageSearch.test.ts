import { VILLAGE_PAGE_SIZE, villageMatches, villagePage } from './villageSearch';

const villages = Array.from({ length: 373 }, (_, i) => ({
  id: `v${i}`,
  name: i % 10 === 0 ? `Rampur ${i}` : `Village ${i}`,
  nameTe: `ఊరు ${i}`,
  mandal: i % 2 === 0 ? 'Suryapet' : 'Kodad',
}));

describe('driver register village picker (#363)', () => {
  it('empty query matches every village, not just the first page', () => {
    expect(villageMatches(villages, '')).toHaveLength(373);
    expect(villageMatches(villages, '  ')).toHaveLength(373);
  });

  it('search semantics unchanged: name, Telugu name and mandal, case-insensitive', () => {
    expect(villageMatches(villages, 'rampur')).toHaveLength(38);
    expect(villageMatches(villages, 'ఊరు 372')).toHaveLength(1);
    expect(villageMatches(villages, 'KODAD')).toHaveLength(186);
    expect(villageMatches(villages, 'no-such-village')).toHaveLength(0);
  });

  it('multi-word queries match across fields in any order (#522)', () => {
    // Village names repeat across mandals: "village + mandal" is how a
    // driver disambiguates, in either order, with stray spaces.
    const rows = [
      { id: 'a', name: 'Rampur', nameTe: 'రాంపూర్', mandal: 'Suryapet' },
      { id: 'b', name: 'Rampur', nameTe: 'రాంపూర్', mandal: 'Kodad' },
      { id: 'c', name: 'Kothapalli', nameTe: 'కొత్తపల్లి', mandal: 'Suryapet' },
    ];
    expect(villageMatches(rows, 'Rampur Suryapet').map((v) => v.id)).toEqual(['a']);
    expect(villageMatches(rows, 'Kodad Rampur').map((v) => v.id)).toEqual(['b']);
    expect(villageMatches(rows, '  Rampur   Suryapet  ').map((v) => v.id)).toEqual(['a']);
    // Mixed scripts: Telugu village name + English mandal.
    expect(villageMatches(rows, 'రాంపూర్ Kodad').map((v) => v.id)).toEqual(['b']);
    expect(villageMatches(rows, 'కొత్తపల్లి Kodad')).toHaveLength(0);
  });

  it('a word that matches nothing still yields no results (#522)', () => {
    expect(villageMatches(villages, 'Rampur NoSuchMandal')).toHaveLength(0);
    expect(villageMatches(villages, 'NoSuchVillage Suryapet')).toHaveLength(0);
  });

  it('pages 8 at a time and reports how many remain hidden', () => {
    const all = villageMatches(villages, '');
    const first = villagePage(all, VILLAGE_PAGE_SIZE);
    expect(first.visible).toHaveLength(8);
    expect(first.remaining).toBe(365);
    const second = villagePage(all, VILLAGE_PAGE_SIZE * 2);
    expect(second.visible).toHaveLength(16);
    expect(second.remaining).toBe(357);
    const end = villagePage(all, 1000);
    expect(end.visible).toHaveLength(373);
    expect(end.remaining).toBe(0);
  });

  it('a village past the first page is reachable by paging, not lost', () => {
    const matches = villageMatches(villages, 'rampur');
    expect(villagePage(matches, VILLAGE_PAGE_SIZE).visible.map((v) => v.id)).not.toContain('v370');
    expect(villagePage(matches, VILLAGE_PAGE_SIZE * 5).visible.map((v) => v.id)).toContain('v370');
  });
});
