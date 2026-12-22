/**
 * #530: Home/Trips poll live trips every 20s. When a refresh fails but
 * earlier orders are already on screen, the stale active trip, offers,
 * stat counts and "No trips right now" empty state must not look current —
 * a driver could chase a taken offer or sit idle while new offers exist.
 * The caller shows the existing `networkError` warning in that case.
 * No orders ever loaded keeps the full ErrorState (no duplicate error UI),
 * a successful refresh clears the warning (driven by query error state,
 * not a latch), and demo mode never warns.
 */
export function showStaleTripsNotice(input: {
  demo: boolean;
  isError: boolean;
  orderCount: number;
}): boolean {
  return !input.demo && input.isError && input.orderCount > 0;
}
