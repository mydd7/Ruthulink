import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, EmptyState, ErrorState, Notice, Screen,
  SectionHeader, SkeletonCard, StatCard, FadeInView, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, orderWeightKg, rupees, useSession } from '@rythulink/api';
import { BatchCard, TripCard } from '../src/components';
import { MY_DRIVER, noOffersKnown, offerBatches, orderActiveStops } from '../src/lib';
import { progressFor, useDelivery } from '../src/store';
import { useAcceptTrip, useDriverEarnings, useLiveDriverProfile, useLiveTrips } from '../src/hooks';
import { showStaleTripsNotice } from '../src/trips-load-state';
import { OnlineCard } from '../src/OnlineCard';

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

  const { accept, acceptBatch, acceptError } = useAcceptTrip(() => query.refetch());
  // Demo mode has no server-side free capacity: use the demo vehicle less active loads.
  const demoFreeKg = DEMO_MODE
    ? Math.max(0, MY_DRIVER.capacityKg - active.reduce((s, o) => s + orderWeightKg(o), 0)) : null;
  const batches = isOnline ? offerBatches(offers, demoFreeKg) : [];
  // #478: no "No trips right now" claim until offers are actually known.
  const noOffers = noOffersKnown({
    demoMode: DEMO_MODE, knownOrders: orders.length, offers: offers.length,
    isLoading: query.isLoading, isError: query.isError,
  });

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
      {/* #530: a failed poll with orders already loaded must not leave the
          stale offers/stats looking current. */}
      {showStaleTripsNotice({ demo: DEMO_MODE, isError: query.isError, orderCount: orders.length }) ? (
        <Notice tone="warn" icon="alert-circle-outline">{t('networkError')}</Notice>
      ) : null}
      {/* Mid-trip the next stop is what the driver glances for (#256):
          an active trip comes before the online switch and the stats. */}
      {active.length > 0 ? (
        <>
          <SectionHeader title={t('activeTrip')} />
          {active.map((order, i) => (
            <TripCard key={order.id} index={i} order={order}
              onPress={() => router.push(`/trip/${order.id}`)} />
          ))}
        </>
      ) : null}
      {/* Going online is the first thing a driver does each shift (#253). */}
      <OnlineCard index={0} />
      {/* Two counts on one row, earnings on its own row (#257): three cards
          in one row squeezed rupee values and Telugu labels at 360px. Same
          layout as shop Home. */}
      <FadeInView index={1}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatCard index={1} icon="truck-check-outline" pastel={0}
            value={String(tripsToday)} label={t('statTripsToday')} />
          <StatCard index={2} icon="bell-ring-outline" pastel={1}
            value={String(offers.length)} label={t('statOffers')} />
        </View>
      </FadeInView>
      <StatCard index={3} icon="cash-multiple" pastel={2}
        value={`₹${rupees(earnedPaise)}`} label={t('statEarnedToday')} />
      <SectionHeader title={t('tripOffers')} />
      {!isOnline ? (
        <EmptyState title={t('noTrips')} hint={t('goOnlineHint')} kind="truck" />
      ) : noOffers ? (
        <EmptyState title={t('noTrips')} kind="truck" />
      ) : null}
      {batches.map((batch, i) => (
        <BatchCard key={`batch-${batch.shopId}`} index={i + 2} batch={batch}
          onAcceptAll={() => { void acceptBatch(batch.orders); }} />
      ))}
      {isOnline && offers.length > 0 ? offers.map((order, i) => (
        <TripCard
          key={order.id} index={i + 3}
          order={order}
          onPress={() => router.push(`/trip/${order.id}`)}
          onAccept={() => accept(order)}
        />
      )) : null}
      <Banner index={4} icon="truck-check-outline" title={t('driverBeforePay')} />
    </Screen>
  );
}
