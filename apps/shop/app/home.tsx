import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, EmptyState, ErrorState, Notice, PrimaryButton, Screen,
  SecondaryButton, SectionHeader, SkeletonCard, StatCard, Card, FadeInView,
  BarChart, useTheme,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, rupees, useSession } from '@rythulink/api';
import { OrderCard } from '../src/components';
import { enableSoundAlert, MY_SHOP } from '../src/lib';
import { ACTIVE_STATES, useShop } from '../src/store';
import { useLiveShopOrders, useLiveShopProfile } from '../src/hooks';

export default function Home() {
  const { t } = useT();
  const router = useRouter();
  const orders = useShop((s) => s.orders);
  const shopName = useShop((s) => s.shopName);
  const sessionName = useSession((s) => s.name);
  const ordersQuery = useLiveShopOrders(true);
  useLiveShopProfile();
  const [soundOn, setSoundOn] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const newOrders = orders.filter((o) => o.state === 'requested');
  const active = orders.filter((o) => (ACTIVE_STATES as readonly string[]).includes(o.state));
  const theme = useTheme();
  const isToday = (createdAt: string) => {
    if (createdAt.startsWith('today')) return true;
    const d = new Date(createdAt);
    return Number.isFinite(d.getTime()) && d.toDateString() === new Date().toDateString();
  };
  const salesToday = orders
    .filter((o) => ['paid', 'ready', 'collected', 'delivered', 'out_for_delivery'].includes(o.state)
      && isToday(o.createdAt))
    .reduce((sum, o) => sum + o.itemTotalPaise, 0);

  return (
    <Screen
      refreshing={refreshing || ordersQuery.isRefetching}
      onRefresh={!DEMO_MODE ? () => {
        setRefreshing(true);
        ordersQuery.refetch().finally(() => setRefreshing(false));
      } : undefined}
      bottom={<PrimaryButton label={t('updateStock')} icon="package-variant-closed"
        onPress={() => router.push('/stock')} />}>
      <AppHeader eyebrow={shopName || sessionName || (DEMO_MODE ? MY_SHOP.name : undefined)}
        title={t('appShop')} subtitle={t('shopHomeSub')} />
      {!DEMO_MODE && ordersQuery.isLoading && orders.length === 0 ? (
        <><Notice tone="info" icon="cloud-outline">{t('serverWaking')}</Notice><SkeletonCard /></>
      ) : null}
      {!DEMO_MODE && ordersQuery.isError && orders.length === 0 ? (
        <ErrorState message={t('networkError')} onRetry={() => { void ordersQuery.refetch(); }} />
      ) : null}
      <FadeInView index={1}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatCard index={1} icon="bell-ring-outline" pastel={1}
            value={String(newOrders.length)} label={t('statNewOrders')} />
          <StatCard index={2} icon="receipt-text-outline" pastel={3}
            value={String(active.length)} label={t('statActiveOrders')} />
          <StatCard index={3} icon="cash-multiple" pastel={0}
            value={`₹${rupees(salesToday)}`} label={t('statSalesToday')} />
        </View>
      </FadeInView>
      {DEMO_MODE ? (
      <Card index={2}>
        <SectionHeader title={t('last7DaysSales')} />
        <BarChart
          color={theme.accent}
          data={[4200, 5100, 3800, 6400, 5900, 7200].map((v, i) => ({
            label: t((['dayThu', 'dayFri', 'daySat', 'daySun', 'dayMon', 'dayTue'] as const)[i]!),
            value: v, display: `₹${(v / 1000).toFixed(1)}k`,
          })).concat([{
            label: t('todayShort'),
            value: Math.max(900, Math.round(salesToday / 100)),
            display: `₹${(Math.max(900, Math.round(salesToday / 100)) / 1000).toFixed(1)}k`,
          }])}
        />
      </Card>
      ) : null}
      <Notice icon="package-variant-closed">{t('stockReminder')}</Notice>
      {soundOn
        ? <Notice tone="ok" icon="bell-ring-outline">{t('soundAlertNote')}</Notice>
        : (
          <SecondaryButton
            label={t('enableSoundAlert')} icon="bell-ring-outline"
            onPress={() => {
              setSoundOn(true);
              void enableSoundAlert(t('newOrders'), t('soundAlertNote'));
            }}
          />
        )}
      <SectionHeader title={t('newOrders')} actionLabel={t('viewAll')}
        onAction={() => router.push('/orders')} />
      {newOrders.length === 0 ? (
        <EmptyState title={t('noOrders')} kind="basket" />
      ) : newOrders.map((order, i) => (
        <OrderCard key={order.id} index={i + 3} order={order}
          onPress={() => router.push(`/order/${order.id}`)} />
      ))}
      <SecondaryButton label={t('history')} icon="history" onPress={() => router.push('/history')} />
    </Screen>
  );
}
