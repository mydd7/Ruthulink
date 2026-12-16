import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, EmptyState, Notice, PrimaryButton, Screen, SecondaryButton,
  SectionHeader, StatCard, ToggleRow, Card, FadeInView, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { rupees } from '@rythulink/api';
import { TripCard } from '../src/components';
import { MY_DRIVER, syncAction } from '../src/lib';
import { progressFor, useDelivery } from '../src/store';

export default function Home() {
  const { t } = useT();
  const router = useRouter();
  const isOnline = useDelivery((s) => s.isOnline);
  const setOnline = useDelivery((s) => s.setOnline);
  const orders = useDelivery((s) => s.orders);
  const progress = useDelivery((s) => s.progress);
  const updateOrder = useDelivery((s) => s.updateOrder);
  const setProgress = useDelivery((s) => s.setProgress);

  const offers = orders.filter(
    (o) => o.fulfilment === 'delivery'
      && (o.state === 'awaiting_driver' || o.state === 'requested')
      && progressFor(progress, o).stage === 'offer',
  );
  const active = orders.filter((o) => {
    const stage = progressFor(progress, o).stage;
    return stage === 'toShop' || stage === 'bags' || stage === 'handover';
  });
  const delivered = orders.filter((o) => o.state === 'delivered');
  const earnedPaise = delivered.reduce((sum, o) => sum + o.deliveryFeePaise, 0);

  const accept = (id: string) => {
    // Driver accepts before the farmer is asked to pay.
    updateOrder(id, { state: 'awaiting_payment', driverName: MY_DRIVER.name });
    setProgress(id, { stage: 'toShop' });
    void syncAction(`/orders/${id}/driver-accept`, 'POST');
    router.push(`/trip/${id}`);
  };

  return (
    <Screen>
      <AppHeader eyebrow={MY_DRIVER.name} title={t('appDelivery')} subtitle={t('deliveryHomeSub')} />
      <FadeInView index={1}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatCard index={1} icon="cash-multiple" pastel={2}
            value={`₹${rupees(earnedPaise)}`} label={t('statEarnedToday')} />
          <StatCard index={2} icon="truck-check-outline" pastel={0}
            value={String(delivered.length)} label={t('statTripsToday')} />
          <StatCard index={3} icon="bell-ring-outline" pastel={1}
            value={String(offers.length)} label={t('statOffers')} />
        </View>
      </FadeInView>
      <Card index={2}>
        <ToggleRow
          label={isOnline ? t('online') : t('offline')}
          sub={t('deliveryHomeSub')}
          value={isOnline}
          onChange={(online) => {
            setOnline(online);
            void syncAction('/drivers/me', 'PATCH', { is_online: online });
          }}
        />
      </Card>
      {active.length > 0 ? (
        <>
          <SectionHeader title={t('activeTrip')} />
          {active.map((order, i) => (
            <TripCard key={order.id} index={i + 3} order={order}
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
          key={order.id} index={i + 3}
          order={order}
          onPress={() => router.push(`/trip/${order.id}`)}
          onAccept={() => accept(order.id)}
        />
      ))}
      <Banner index={4} icon="truck-check-outline" title={t('driverBeforePay')} />
    </Screen>
  );
}
