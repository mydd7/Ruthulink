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
