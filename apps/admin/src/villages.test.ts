import { describe, expect, it } from 'vitest';
import { VILLAGE_PAGE, filterVillages, pageVillages } from './villages';

// Regression tests for #369: the admin villages list used to render
// filter(...).slice(0, 60) with no count and no show-more, silently hiding
// every match past 60. The helper must expose the full match count and the
// remaining count so the UI can page through all matches.

const village = (n: number, mandal = 'Penpahad') => ({
  id: `v-${n}`,
  name: `Village ${n}`,
  nameTe: `గ్రామం ${n}`,
  mandal,
  lat: 17.1,
  lng: 78.4,
});

const many = Array.from({ length: 373 }, (_, i) => village(i));

describe('filterVillages (existing search semantics)', () => {
  it('blank or whitespace query matches all villages', () => {
    expect(filterVillages(many, '')).toHaveLength(373);
    expect(filterVillages(many, '   ')).toHaveLength(373);
  });

  it('matches name, Telugu name and mandal, case-insensitively, trimmed', () => {
    const list = [village(1, 'Penpahad'), village(2, 'Kodad')];
    expect(filterVillages(list, 'village 1').map((v) => v.id)).toEqual(['v-1']);
    expect(filterVillages(list, 'గ్రామం 2').map((v) => v.id)).toEqual(['v-2']);
    expect(filterVillages(list, '  KODAD ').map((v) => v.id)).toEqual(['v-2']);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterVillages(many, 'no-such-place')).toEqual([]);
  });
});

describe('pageVillages (#369 silent-cap regression)', () => {
  it('first page reports the full match count and what remains hidden', () => {
    const page = pageVillages(many, VILLAGE_PAGE);
    expect(VILLAGE_PAGE).toBe(60);
    expect(page.visible).toHaveLength(60);
    expect(page.shownCount).toBe(60);
    expect(page.total).toBe(373);
    expect(page.remaining).toBe(313);
    expect(page.hasMore).toBe(true);
  });

  it('paging by one page at a time eventually reaches every match', () => {
    let shown = VILLAGE_PAGE;
    while (pageVillages(many, shown).hasMore) shown += VILLAGE_PAGE;
    const page = pageVillages(many, shown);
    expect(page.visible).toHaveLength(373);
    expect(page.shownCount).toBe(373);
    expect(page.remaining).toBe(0);
    expect(page.hasMore).toBe(false);
    // The last village (unreachable under the old slice(0, 60)) is visible.
    expect(page.visible[372]?.id).toBe('v-372');
  });

  it('clamps shown beyond the match count and handles zero matches', () => {
    const over = pageVillages(many.slice(0, 5), 600);
    expect(over.visible).toHaveLength(5);
    expect(over.shownCount).toBe(5);
    expect(over.remaining).toBe(0);
    expect(over.hasMore).toBe(false);

    const none = pageVillages([], VILLAGE_PAGE);
    expect(none.visible).toEqual([]);
    expect(none.shownCount).toBe(0);
    expect(none.total).toBe(0);
    expect(none.remaining).toBe(0);
    expect(none.hasMore).toBe(false);
  });
});
