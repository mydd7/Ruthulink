/**
 * Shop-registration mandal search (#365). There are 23 Suryapet mandals;
 * the picker pages through matches with a count instead of silently
 * capping at the first 12 — Suryapet itself is 21st alphabetically, so
 * an owner there could conclude his mandal is unlisted or pick a wrong
 * nearby one and save the shop at wrong coordinates.
 */
export const MANDAL_PAGE_SIZE = 12;

/** Empty query = every mandal; a query searches the name. */
export function mandalMatches<T extends { name: string }>(mandals: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return mandals;
  return mandals.filter((m) => m.name.toLowerCase().includes(q));
}

/** The visible slice for a "show more" limit, plus how many are still hidden. */
export function mandalPage<T>(matches: T[], limit: number): { visible: T[]; remaining: number } {
  const visible = matches.slice(0, Math.max(0, limit));
  return { visible, remaining: Math.max(0, matches.length - visible.length) };
}
