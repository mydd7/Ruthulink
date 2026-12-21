/**
 * Claim-search filtering + paging (#396). The directory has 272 shops, so a
 * mandal search matches far more than one screenful; results page in steps
 * of CLAIM_PAGE_SIZE with the remaining count shown, never silently capped.
 */
export const CLAIM_PAGE_SIZE = 30;

export interface ClaimShopLike {
  name: string;
  mandal?: string | null;
  address?: string | null;
  claimed?: boolean;
}

/** Searching matches name/mandal/address (claimed shops included, shown as
 * already claimed); the default list is unclaimed shops only. */
export function filterClaimShops<T extends ClaimShopLike>(shops: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return shops.filter((s) => !s.claimed);
  return shops.filter((s) => [s.name, s.mandal ?? '', s.address ?? '']
    .some((v) => v.toLowerCase().includes(q)));
}

export function claimResultsPage<T>(
  filtered: T[],
  pages: number,
): { visible: T[]; remaining: number } {
  const visible = filtered.slice(0, CLAIM_PAGE_SIZE * Math.max(1, pages));
  return { visible, remaining: filtered.length - visible.length };
}
