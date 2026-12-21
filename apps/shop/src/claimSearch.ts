/**
 * Claim-flow shop search (#361). The directory holds 272 shops; the list
 * pages through matches instead of silently capping at the first page, so
 * an owner past the cut does not conclude his shop is unlisted and register
 * a duplicate.
 */
export const CLAIM_PAGE_SIZE = 30;

export type ClaimShopRow = {
  name: string;
  mandal?: string | null;
  address?: string | null;
  claimed?: boolean;
};

/** Empty query = unclaimed shops only; a query searches name/mandal/address. */
export function claimMatches<T extends ClaimShopRow>(shops: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return shops.filter((s) => !s.claimed);
  return shops.filter((s) => [s.name, s.mandal ?? '', s.address ?? '']
    .some((v) => v.toLowerCase().includes(q)));
}

/** The visible slice for a "show more" limit, plus how many are still hidden. */
export function claimPage<T>(matches: T[], limit: number): { visible: T[]; remaining: number } {
  const visible = matches.slice(0, Math.max(0, limit));
  return { visible, remaining: Math.max(0, matches.length - visible.length) };
}
