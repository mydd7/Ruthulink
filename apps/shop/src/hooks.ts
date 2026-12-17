// Live data hooks: fetch shop orders/profile from the API into the store.
// Demo mode is a no-op (seeded store). Screens render loading/error from
// the returned query; pull-to-refresh calls refetch.
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DEMO_MODE, fetchMyShop, fetchOrders, useSession } from '@rythulink/api';
import { useShop } from './store';

export function useLiveShopOrders(poll = false) {
  const loggedIn = useSession((s) => s.loggedIn);
  const setOrders = useShop((s) => s.setOrders);
  const query = useQuery({
    queryKey: ['shop-orders'],
    enabled: loggedIn && !DEMO_MODE,
    queryFn: fetchOrders,
    refetchInterval: poll ? 20_000 : false,
  });
  useEffect(() => {
    if (query.data) setOrders(query.data);
  }, [query.data, setOrders]);
  return query;
}

export function useLiveShopProfile() {
  const loggedIn = useSession((s) => s.loggedIn);
  const setOpen = useShop((s) => s.setOpen);
  const setShopName = useShop((s) => s.setShopName);
  const query = useQuery({
    queryKey: ['shop-profile'],
    enabled: loggedIn && !DEMO_MODE,
    queryFn: fetchMyShop,
  });
  useEffect(() => {
    if (query.data) {
      setOpen(query.data.isOpen);
      if (query.data.name) setShopName(query.data.name);
    }
  }, [query.data, setOpen, setShopName]);
  return query;
}
