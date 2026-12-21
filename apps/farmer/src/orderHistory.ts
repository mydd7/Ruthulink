import type { Order } from '@rythulink/api';

/** Append an older-orders page, deduped by id (a new order placed between
 * page fetches shifts offsets, so pages can overlap by one). */
export function mergeOrderPages(existing: Order[], page: Order[]): Order[] {
  const seen = new Set(existing.map((o) => o.id));
  return [...existing, ...page.filter((o) => !seen.has(o.id))];
}

/** A full page means older orders may exist; a short page proves none do.
 * The total is unknown, so no count is ever shown. */
export function hasOlderOrders(lastPageSize: number, pageSize: number): boolean {
  return lastPageSize >= pageSize;
}
