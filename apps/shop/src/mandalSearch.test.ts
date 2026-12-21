import { MANDAL_PAGE_SIZE, mandalMatches, mandalPage } from './mandalSearch';

// The real 23 Suryapet mandals, alphabetical as bundled: Suryapet itself
// is 21st, so the old slice(0, 12) hid it until the owner searched.
const NAMES = [
  'Ananthagiri', 'Atmakur (S)', 'Chilkur', 'Chinthalapalem', 'Chivemla',
  'Garidepally', 'Huzurnagar', 'Jajireddygudem', 'Kodad', 'Maddirala',
  'Mattampally', 'Mellachervu', 'Mothey', 'Munagala', 'Nadigudem',
  'Nagaram', 'Nereducherla', 'Nuthanakal', 'Palakeedu', 'Penpahad',
  'Suryapet', 'Thirumalagiri', 'Thungaturthy',
];
const mandals = NAMES.map((name) => ({ name, lat: 0, lng: 0 }));

describe('shop register mandal picker (#365)', () => {
  it('empty query matches every mandal, not just the first page', () => {
    expect(mandalMatches(mandals, '')).toHaveLength(23);
    expect(mandalMatches(mandals, '  ')).toHaveLength(23);
  });

  it('search semantics unchanged: name, case-insensitive', () => {
    expect(mandalMatches(mandals, 'surya').map((m) => m.name)).toEqual(['Suryapet']);
    expect(mandalMatches(mandals, 'THIRU').map((m) => m.name)).toEqual(['Thirumalagiri']);
    expect(mandalMatches(mandals, 'no-such-mandal')).toHaveLength(0);
  });

  it('pages 12 at a time and reports how many remain hidden', () => {
    const all = mandalMatches(mandals, '');
    const first = mandalPage(all, MANDAL_PAGE_SIZE);
    expect(first.visible).toHaveLength(12);
    expect(first.remaining).toBe(11);
    const second = mandalPage(all, MANDAL_PAGE_SIZE * 2);
    expect(second.visible).toHaveLength(23);
    expect(second.remaining).toBe(0);
  });

  it('Suryapet past the first page is reachable by paging, not lost', () => {
    const all = mandalMatches(mandals, '');
    expect(mandalPage(all, MANDAL_PAGE_SIZE).visible.map((m) => m.name))
      .not.toContain('Suryapet');
    expect(mandalPage(all, MANDAL_PAGE_SIZE * 2).visible.map((m) => m.name))
      .toContain('Suryapet');
  });
});
