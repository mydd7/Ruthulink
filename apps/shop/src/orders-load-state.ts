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
