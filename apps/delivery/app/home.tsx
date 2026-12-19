import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, EmptyState, ErrorState, Notice, Screen,
  SectionHeader, SkeletonCard, StatCard, FadeInView, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, rupees, useSession } from '@rythulink/api';
import { TripCard } from '../src/components';
import { MY_DRIVER, orderActiveStops } from '../src/lib';
import { progressFor, useDelivery } from '../src/store';
import { useAcceptTrip, useDriverEarnings, useLiveDriverProfile, useLiveTrips } from '../src/hooks';

export default function Home() {
  const { t } = useT();
  const router = useRouter();
  const isOnline = useDelivery((s) => s.isOnline);
  const orders = useDelivery((s) => s.orders);
  const progress = useDelivery((s) => s.progress);
  const driverName = useDelivery((s) => s.driverName);
  const sessionName = useSession((s) => s.name);
  const query = useLiveTrips(true);
  useLiveDriverProfile();
  const [refreshing, setRefreshing] = useState(false);

  const offers = orders.filter(
    (o) => o.fulfilment === 'delivery'
      && (o.state === 'awaiting_driver' || o.state === 'requested')
      && progressFor(progress, o).stage === 'offer',
  );
  const active = orderActiveStops(orders.filter((o) => {
    const stage = progressFor(progress, o).stage;
    return stage === 'toShop' || stage === 'bags' || stage === 'handover' || stage === 'returning';
  }), (o) => progressFor(progress, o).stage);
  const isToday = (createdAt: string) => {
    if (createdAt.startsWith('today')) return true;
    const d = new Date(createdAt);
    return Number.isFinite(d.getTime()) && d.toDateString() === new Date().toDateString();
  };
  const delivered = orders.filter((o) => o.state === 'delivered' && isToday(o.createdAt));
  // Live: today's figures from the server (counted on the day delivered, #44).
  const today = useDriverEarnings().data?.days.at(-1);
  const earnedPaise = today ? today.earnedPaise : delivered.reduce((sum, o) => sum + o.deliveryFeePaise, 0);
  const tripsToday = today ? today.trips : delivered.length;

  const { accept, acceptError } = useAcceptTrip(() => query.refetch());

  return (
    <Screen
      refreshing={refreshing || query.isRefetching}
      onRefresh={!DEMO_MODE ? () => {
        setRefreshing(true);
        query.refetch().finally(() => setRefreshing(false));
      } : undefined}>
      <AppHeader eyebrow={driverName || sessionName || (DEMO_MODE ? MY_DRIVER.name : undefined)}
        title={t('appDelivery')} subtitle={t('deliveryHomeSub')} />
      {acceptError ? <Notice tone="warn" icon="alert-circle-outline">{acceptError}</Notice> : null}
      {!DEMO_MODE && query.isLoading && orders.length === 0 ? (
        <><Notice tone="info" icon="cloud-outline">{t('serverWaking')}</Notice><SkeletonCard /></>
      ) : null}
      {!DEMO_MODE && query.isError && orders.length === 0 ? (
        <ErrorState message={t('networkError')} onRetry={() => { void query.refetch(); }} />
      ) : null}
      <FadeInView index={1}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatCard index={1} icon="cash-multiple" pastel={2}
            value={`₹${rupees(earnedPaise)}`} label={t('statEarnedToday')} />
          <StatCard index={2} icon="truck-check-outline" pastel={0}
            value={String(tripsToday)} label={t('statTripsToday')} />
          <StatCard index={3} icon="bell-ring-outline" pastel={1}
            value={String(offers.length)} label={t('statOffers')} />
        </View>
      </FadeInView>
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
          onAccept={() => accept(order)}
        />
      ))}
      <Banner index={4} icon="truck-check-outline" title={t('driverBeforePay')} />
    </Screen>
  );
}
