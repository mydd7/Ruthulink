// Live data hooks: fetch shop orders/profile from the API into the store.
// Demo mode is a no-op (seeded store). Screens render loading/error from
// the returned query; pull-to-refresh calls refetch.
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DEMO_MODE, fetchMyShop, fetchOrders, useSession } from '@rythulink/api';
import { useShop } from './store';
import { countNewRequests, ringNewOrder } from './alerts';

/** Fetch + new-order detection live in queryFn so it runs once per fetch,
 *  however many screens observe the query (no double ringing). */
async function fetchOrdersAndAlert() {
  const list = await fetchOrders();
  const fresh = countNewRequests(list);
  if (fresh > 0 && useShop.getState().alertsOn) void ringNewOrder(fresh);
  return list;
}

export function useLiveShopOrders(poll = false, enabled = true) {
  const loggedIn = useSession((s) => s.loggedIn);
  const setOrders = useShop((s) => s.setOrders);
  const query = useQuery({
    queryKey: ['shop-orders'],
    enabled: loggedIn && !DEMO_MODE && enabled,
    queryFn: fetchOrdersAndAlert,
    refetchInterval: poll ? 20_000 : false,
  });
  useEffect(() => {
    if (query.data) setOrders(query.data);
  }, [query.data, setOrders]);
  return query;
}

export function useLiveShopProfile() {
  const loggedIn = useSession((s) => s.loggedIn);
  const setProfile = useShop((s) => s.setProfile);
  const query = useQuery({
    queryKey: ['shop-profile'],
    enabled: loggedIn && !DEMO_MODE,
    queryFn: fetchMyShop,
  });
  useEffect(() => {
    if (query.data) setProfile(query.data);
  }, [query.data, setProfile]);
  return query;
}
