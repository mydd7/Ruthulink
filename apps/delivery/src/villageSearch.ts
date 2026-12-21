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

/** Empty query = every village; a query searches name/Telugu name/mandal. */
export function villageMatches<T extends VillageRow>(villages: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return villages;
  return villages.filter((v) => `${v.name} ${v.nameTe} ${v.mandal}`.toLowerCase().includes(q));
}

/** The visible slice for a "show more" limit, plus how many are still hidden. */
export function villagePage<T>(matches: T[], limit: number): { visible: T[]; remaining: number } {
  const visible = matches.slice(0, Math.max(0, limit));
  return { visible, remaining: Math.max(0, matches.length - visible.length) };
}
