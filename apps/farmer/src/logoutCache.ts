import type { QueryClient } from '@tanstack/react-query';
import type { Order } from '@rythulink/api';

/**
 * Query keys holding one farmer's private data: the orders list (Home
 * Buy-again / Orders tab) and order detail (shop UPI, pickup/delivery
 * codes). Public keys (products, directory-shops, product) are not here:
 * they stay cached for offline guest browsing.
 */
export const PRIVATE_FARMER_QUERY_KEYS: readonly (readonly string[])[] = [
  ['farmer-orders'],
  ['order'],
  ['farmer-alerts'],
];

/**
 * On a logged-in -> logged-out transition (manual logout, account
 * deletion, or a 401), drop the previous farmer's private queries and
 * orders so the next login on a shared phone never sees them (#432).
 * Before this, only the 401 path cleared the cache; manual logout left
 * `farmer-orders` cached and Home/Orders re-seeded the store from it.
 * The guest cart is preserved on purpose and is not touched here.
 * Returns true when a clear happened.
 */
export function clearPrivateFarmerDataOnLogout(
  wasLoggedIn: boolean,
  loggedIn: boolean,
  queryClient: Pick<QueryClient, 'removeQueries'>,
  setOrders: (orders: Order[]) => void,
): boolean {
  if (!wasLoggedIn || loggedIn) return false;
  for (const queryKey of PRIVATE_FARMER_QUERY_KEYS) {
    // Prefix match: ['order'] also removes ['order', id] detail entries.
    queryClient.removeQueries({ queryKey: [...queryKey] });
  }
  setOrders([]);
  return true;
}
