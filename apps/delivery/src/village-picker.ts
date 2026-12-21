import type { VillageOption } from '@rythulink/api';

/**
 * Home-village picker paging for driver registration (#398).
 * The picker used to render only the first 8 matches with no hint more
 * existed, so searching a mandal name could hide the driver's own village.
 */
export const VILLAGE_PAGE_SIZE = 8;

export function filterVillages(villages: VillageOption[], search: string): VillageOption[] {
  const q = search.trim().toLowerCase();
  if (!q) return villages;
  return villages.filter((v) => `${v.name} ${v.nameTe} ${v.mandal}`.toLowerCase().includes(q));
}

export function villagePage(
  matches: VillageOption[],
  pages: number,
): { shown: VillageOption[]; remaining: number } {
  const shown = matches.slice(0, Math.max(1, pages) * VILLAGE_PAGE_SIZE);
  return { shown, remaining: matches.length - shown.length };
}
