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

/** Warn above a previously loaded list when the latest refresh failed
 * (#518): the states on screen may be stale and must not look current.
 * Empty list gets the full error state instead; guest/demo never fetch. */
export function showStaleOrdersNotice(args: {
  loggedIn: boolean; demoMode: boolean; isError: boolean; orderCount: number;
}): boolean {
  return args.loggedIn && !args.demoMode && args.isError && args.orderCount > 0;
}

/** Warn on the order detail screen when the latest poll/refresh failed
 * but a cached order is on screen (#623): its state may be stale and
 * must not look live/current. No cached order gets the full error state
 * instead; guest/demo never fetch. */
export function showStaleOrderNotice(args: {
  loggedIn: boolean; demoMode: boolean; isError: boolean; hasOrder: boolean;
}): boolean {
  return args.loggedIn && !args.demoMode && args.isError && args.hasOrder;
}

/** Busy state for the stale-order Retry button (#705): while the order
 * query is fetching, Retry must look busy and ignore repeat taps, like
 * every other in-flight action on the screen. Existing EN/TE strings. */
export function staleOrderRetryState(isFetching: boolean): {
  disabled: boolean; labelKey: 'loading' | 'retry';
} {
  return isFetching
    ? { disabled: true, labelKey: 'loading' }
    : { disabled: false, labelKey: 'retry' };
}
