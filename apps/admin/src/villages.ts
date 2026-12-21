// Pure helpers for the admin villages list (#369). Kept side-effect free so
// they are unit tested directly (src/villages.test.ts), like src/lib.ts.

/** Villages revealed per page; matches the previous hard cap of 60. */
export const VILLAGE_PAGE = 60;

export interface VillageSearchFields {
  name: string;
  nameTe: string;
  mandal: string;
}

/**
 * Existing search semantics, unchanged: blank query matches all; otherwise
 * a case-insensitive substring match over name + Telugu name + mandal.
 */
export function filterVillages<T extends VillageSearchFields>(
  villages: T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return villages;
  return villages.filter((v) =>
    `${v.name} ${v.nameTe} ${v.mandal}`.toLowerCase().includes(q));
}

export interface VillagePage<T> {
  visible: T[];
  shownCount: number;
  total: number;
  remaining: number;
  hasMore: boolean;
}

/**
 * One page of the filtered list plus the real counts the UI needs to say
 * "Showing X of Y" and "Show more (N remaining)" instead of silently
 * capping at the first page (#369).
 */
export function pageVillages<T>(matches: T[], shown: number): VillagePage<T> {
  const total = matches.length;
  const shownCount = Math.max(0, Math.min(shown, total));
  const remaining = total - shownCount;
  return {
    visible: matches.slice(0, shownCount),
    shownCount,
    total,
    remaining,
    hasMore: remaining > 0,
  };
}
