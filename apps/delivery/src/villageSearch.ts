/**
 * Driver-registration home-village search (#363). There are 373 villages;
 * the picker pages through matches with a count instead of silently
 * capping at the first 8, so a driver past the cut does not conclude his
 * village is unlisted or pick the wrong one.
 */
export const VILLAGE_PAGE_SIZE = 8;

export type VillageRow = {
  name: string;
  nameTe: string;
  mandal: string;
};

/**
 * Empty query = every village; a query searches name/Telugu name/mandal.
 * Every query word must match somewhere (#522): village names repeat
 * across mandals, so "Rampur Suryapet" (or mandal-first, or Telugu name +
 * English mandal) is how a driver disambiguates — one whole-query
 * substring test never matches those, since the words are not adjacent
 * in the haystack. A word matching nothing still yields no results.
 */
export function villageMatches<T extends VillageRow>(villages: T[], query: string): T[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return villages;
  return villages.filter((v) => {
    const haystack = `${v.name} ${v.nameTe} ${v.mandal}`.toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}

/** The visible slice for a "show more" limit, plus how many are still hidden. */
export function villagePage<T>(matches: T[], limit: number): { visible: T[]; remaining: number } {
  const visible = matches.slice(0, Math.max(0, limit));
  return { visible, remaining: Math.max(0, matches.length - visible.length) };
}
