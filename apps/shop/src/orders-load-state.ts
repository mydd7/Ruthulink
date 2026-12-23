// Whether shop order screens may show zero/empty states yet (#410).
// Before the first live fetch settles, "0 new orders / all caught up /
// no orders" would be a guess, not a fact. Cached orders always win
// over a pending or failed refetch, like the profile card in #406.
export type OrdersLoadState = 'loading' | 'error' | 'ready';

export function ordersLoadState(input: {
  demo: boolean;
  isLoading: boolean;
  isError: boolean;
  count: number;
}): OrdersLoadState {
  if (input.demo || input.count > 0) return 'ready';
  if (input.isLoading) return 'loading';
  if (input.isError) return 'error';
  return 'ready';
}

/**
 * Warn above previously loaded orders when the latest refresh failed
 * (#524, History #607): Home stats / "all caught up", Orders chip
 * counts and History past orders / 7-day sales may be stale — a new
 * order inside its 30-minute accept window must not hide behind a
 * silent network drop. Nothing loaded yet gets the full error
 * state instead; demo never fetches. `count` is all loaded orders, not
 * just active ones, so a stale "No orders" is warned about too.
 */
export function showStaleOrdersNotice(input: {
  demo: boolean;
  isError: boolean;
  count: number;
}): boolean {
  return !input.demo && input.isError && input.count > 0;
}

/**
 * Whether the Orders filter chips may show their counts (#516). The
 * chips render above the skeleton/error state, so an unconditional
 * count reads "All (0) · New (0) …" before the first fetch settles —
 * the same guessed zero #410 removed from Home/History. Counts show
 * once the load is 'ready': settled (genuine zero included), demo, or
 * cached active orders present.
 */
export function showOrderFilterCounts(input: {
  demo: boolean;
  isLoading: boolean;
  isError: boolean;
  count: number;
}): boolean {
  return ordersLoadState(input) === 'ready';
}

/**
 * Warn on the order detail screen when its 20s refresh failed but a
 * cached order is on screen (#619): payment/handover state and
 * deadlines may be old, so the shop must not act on them as current.
 * No cached order gets the full error state instead; demo never
 * fetches. Mirrors the Home/Orders stale notice (#524).
 */
export function showStaleOrderDetailNotice(input: {
  demo: boolean;
  isError: boolean;
  hasOrder: boolean;
}): boolean {
  return !input.demo && input.isError && input.hasOrder;
}
