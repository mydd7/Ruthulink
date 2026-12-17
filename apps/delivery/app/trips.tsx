import React, { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  AppHeader, EmptyState, ErrorState, Notice, Screen, SectionHeader, SkeletonCard,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, useSession } from '@rythulink/api';
import { TripCard } from '../src/components';
import { MY_DRIVER, syncAction } from '../src/lib';
import { progressFor, useDelivery } from '../src/store';
import { useLiveTrips } from '../src/hooks';

export default function Trips() {
  const { t } = useT();
  const router = useRouter();
  const isOnline = useDelivery((s) => s.isOnline);
  const orders = useDelivery((s) => s.orders);
  const progress = useDelivery((s) => s.progress);
  const updateOrder = useDelivery((s) => s.updateOrder);
  const setProgress = useDelivery((s) => s.setProgress);
  const [refreshing, setRefreshing] = useState(false);
  const driverName = useDelivery((s) => s.driverName);
  const sessionName = useSession((s) => s.name);
  const query = useLiveTrips(true);
  const [acceptError, setAcceptError] = useState('');
  const acceptingRef = useRef<string | null>(null);

  const offers = orders.filter(
    (o) => o.fulfilment === 'delivery'
      && (o.state === 'awaiting_driver' || o.state === 'requested')
      && progressFor(progress, o).stage === 'offer',
  );
  const active = orders.filter((o) => {
    const stage = progressFor(progress, o).stage;
    return stage === 'toShop' || stage === 'bags' || stage === 'handover';
  });

  const accept = (id: string) => {
    if (acceptingRef.current) return;
    acceptingRef.current = id;
    setAcceptError('');
    const name = driverName || sessionName || (DEMO_MODE ? MY_DRIVER.name : '');
    updateOrder(id, { state: 'awaiting_payment', driverName: name });
    setProgress(id, { stage: 'toShop' });
    void syncAction(`/orders/${id}/driver-accept`, 'POST').then((result) => {
      acceptingRef.current = null;
      if (result === 'error') {
        updateOrder(id, { state: 'awaiting_driver', driverName: undefined });
        setProgress(id, { stage: 'offer' });
        setAcceptError(t('errorGeneric'));
        void query.refetch();
      }
    });
    router.push(`/trip/${id}`);
  };

  return (
    <Screen
      refreshing={refreshing || query.isRefetching}
      onRefresh={() => {
        setRefreshing(true);
        if (DEMO_MODE) { setTimeout(() => setRefreshing(false), 700); return; }
        query.refetch().finally(() => setRefreshing(false));
      }}
    >
      <AppHeader title={t('tripOffers')} subtitle={t('deliveryHomeSub')} />
      {acceptError ? <Notice tone="warn" icon="alert-circle-outline">{acceptError}</Notice> : null}
      {!DEMO_MODE && query.isLoading && orders.length === 0 ? (
        <><Notice tone="info" icon="cloud-outline">{t('serverWaking')}</Notice><SkeletonCard /></>
      ) : null}
      {!DEMO_MODE && query.isError && orders.length === 0 ? (
        <ErrorState message={t('networkError')} onRetry={() => { void query.refetch(); }} />
      ) : null}
      {active.length > 0 ? (
        <>
          <SectionHeader title={t('activeTrip')} />
          {active.map((order, i) => (
            <TripCard key={order.id} index={i + 1} order={order}
              onPress={() => router.push(`/trip/${order.id}`)} />
          ))}
        </>
      ) : null}
      <SectionHeader title={t('tripOffers')} />
      {!isOnline ? (
        <>
          <Notice icon="wifi-off">{t('offline')}</Notice>
          <EmptyState title={t('noTrips')} kind="truck" />
        </>
      ) : offers.length === 0 ? (
        <EmptyState title={t('noTrips')} kind="truck" />
      ) : offers.map((order, i) => (
        <TripCard
          key={order.id} index={i + 2}
          order={order}
          onPress={() => router.push(`/trip/${order.id}`)}
          onAccept={() => accept(order.id)}
        />
      ))}
    </Screen>
  );
}
