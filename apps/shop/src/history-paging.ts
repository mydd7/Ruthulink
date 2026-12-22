import type { Order } from '@rythulink/api';

/** Append an older-orders page, deduped by id (a new order arriving between
 * page fetches shifts offsets, so pages can overlap; a first-page refetch
 * can likewise re-include already-loaded older orders). First occurrence
 * wins, so the freshest copy of an order is the one shown. */
export function mergeOrderPages(existing: Order[], page: Order[]): Order[] {
  const seen = new Set(existing.map((o) => o.id));
  return [...existing, ...page.filter((o) => !seen.has(o.id))];
}

/** A full page means older orders may exist; a short page proves none do.
 * The total is unknown, so no count is ever shown. */
export function hasOlderOrders(lastPageSize: number, pageSize: number): boolean {
  return lastPageSize >= pageSize;
}

/**
 * Which empty state History shows (#571). Orders loaded but none past yet
 * (a first live order, or a full first page of active orders) must not
 * read as "No orders yet" — those orders are on the Orders tab. Only a
 * genuinely empty order list keeps the no-orders wording.
 */
export function historyEmptyState(
  totalCount: number, pastCount: number,
): 'noOrders' | 'noPastOrders' | null {
  if (pastCount > 0) return null;
  return totalCount > 0 ? 'noPastOrders' : 'noOrders';
}
