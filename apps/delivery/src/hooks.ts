// Live data hooks: trip offers + assigned trips + driver profile from the
// API into the store. Demo mode is a no-op (seeded store).
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  DEMO_MODE, fetchDriverOffers, fetchMyDriver, fetchOrders, useSession,
  type Order,
} from '@rythulink/api';
import { useDelivery } from './store';

export function useLiveTrips(poll = false) {
  const loggedIn = useSession((s) => s.loggedIn);
  const setOrders = useDelivery((s) => s.setOrders);
  const query = useQuery({
    queryKey: ['driver-trips'],
    enabled: loggedIn && !DEMO_MODE,
    queryFn: async (): Promise<Order[]> => {
      // Offers 403 until the driver is approved; assigned trips still load.
      const [offers, mine] = await Promise.all([
        fetchDriverOffers().catch(() => [] as Order[]),
        fetchOrders(),
      ]);
      const byId = new Map<string, Order>();
      for (const o of [...mine, ...offers]) byId.set(o.id, o);
      return [...byId.values()];
    },
    refetchInterval: poll ? 20_000 : false,
  });
  useEffect(() => {
    if (query.data) setOrders(query.data);
  }, [query.data, setOrders]);
  return query;
}

export function useLiveDriverProfile() {
  const loggedIn = useSession((s) => s.loggedIn);
  const setOnline = useDelivery((s) => s.setOnline);
  const setDriverName = useDelivery((s) => s.setDriverName);
  const query = useQuery({
    queryKey: ['driver-profile'],
    enabled: loggedIn && !DEMO_MODE,
    queryFn: fetchMyDriver,
  });
  useEffect(() => {
    if (query.data) {
      setOnline(query.data.isOnline);
      if (query.data.name) setDriverName(query.data.name);
    }
  }, [query.data, setOnline, setDriverName]);
  return query;
}
