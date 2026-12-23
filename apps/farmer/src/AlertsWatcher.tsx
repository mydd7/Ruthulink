import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DEMO_MODE, useSession, type Order } from '@rythulink/api';
import { useLangStore } from '@rythulink/i18n';
import { alertsToRing, fetchAlerts, onAlertTap, registerAlerts, resetSeenAlerts, ring, setupAlerts } from './alerts';
import { stopPolling } from './orderActions';
import { useFarmer } from './store';

const POLL_MS = 20_000;

/** Read the alerts list only while an order can still change. */
export const hasLiveOrder = (orders: Pick<Order, 'state' | 'refundStatus'>[]) =>
  orders.some((o) => !stopPolling(o));

/** Keeps the farmer's alerts going on every screen (#711). Draws nothing. */
export function AlertsWatcher() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const loggedIn = useSession((s) => s.loggedIn);
  const lang = useLangStore((s) => s.lang);
  const alertsOn = useFarmer((s) => s.alertsOn);
  const live = useFarmer((s) => hasLiveOrder(s.orders));

  useEffect(() => {
    setupAlerts();
    return onAlertTap((id) => {
      try { router.push(`/order/${id}` as never); } catch { /* navigation not ready */ }
    });
  }, [router]);

  // Launch, login, a language change, or turning alerts on: tell the server.
  useEffect(() => {
    if (!loggedIn) { resetSeenAlerts(); return; }
    void registerAlerts(alertsOn, lang);
  }, [loggedIn, alertsOn, lang]);

  useQuery({
    queryKey: ['farmer-alerts'],
    enabled: loggedIn && live && !DEMO_MODE,
    refetchInterval: POLL_MS,
    // Ringing sits in queryFn so it runs once per read.
    queryFn: async () => {
      const rows = await fetchAlerts();
      const fresh = alertsToRing(rows);
      for (const alert of fresh) await ring(alert, useFarmer.getState().alertsOn);
      if (fresh.length) {
        void queryClient.invalidateQueries({ queryKey: ['farmer-orders'] });
        void queryClient.invalidateQueries({ queryKey: ['order'] });
      }
      return rows;
    },
  });
  return null;
}
