import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  AppHeader, EmptyState, Notice, Screen, SectionHeader,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { TripCard } from '../src/components';
import { MY_DRIVER, syncAction } from '../src/lib';
import { progressFor, useDelivery } from '../src/store';

export default function Trips() {
  const { t } = useT();
  const router = useRouter();
  const isOnline = useDelivery((s) => s.isOnline);
  const orders = useDelivery((s) => s.orders);
  const progress = useDelivery((s) => s.progress);
  const updateOrder = useDelivery((s) => s.updateOrder);
  const setProgress = useDelivery((s) => s.setProgress);
  const [refreshing, setRefreshing] = useState(false);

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
    // Driver accepts before the farmer is asked to pay.
    updateOrder(id, { state: 'awaiting_payment', driverName: MY_DRIVER.name });
    setProgress(id, { stage: 'toShop' });
    void syncAction(`/orders/${id}/driver-accept`, 'POST');
    router.push(`/trip/${id}`);
  };

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); setTimeout(() => setRefreshing(false), 700); }}
    >
      <AppHeader title={t('tripOffers')} subtitle={t('deliveryHomeSub')} />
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
