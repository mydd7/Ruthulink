/**
 * Register-shop mandal picker paging (#402). The picker used to slice the
 * first 12 of 23 Suryapet mandals with no way to reach the rest except
 * typing the exact name. Page instead, and report how many remain so the
 * list never looks complete when it is not.
 */
export const MANDAL_PAGE_SIZE = 12;

export interface MandalPage<T> {
  visible: T[];
  remaining: number;
}

export const filterMandals = <T extends { name: string }>(mandals: T[], query: string): T[] => {
  const q = query.trim().toLowerCase();
  return mandals.filter((m) => !q || m.name.toLowerCase().includes(q));
};

export const mandalPage = <T>(matches: T[], limit: number): MandalPage<T> => ({
  visible: matches.slice(0, limit),
  remaining: Math.max(0, matches.length - limit),
});
