import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  AppHeader, EmptyState, ErrorState, Notice, Screen, SkeletonCard,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE } from '@rythulink/api';
import { OrderCard } from '../src/components';
import { ACTIVE_STATES, useShop } from '../src/store';
import { useLiveShopOrders } from '../src/hooks';

export default function Orders() {
  const { t } = useT();
  const router = useRouter();
  const orders = useShop((s) => s.orders)
    .filter((o) => (ACTIVE_STATES as readonly string[]).includes(o.state));
  const query = useLiveShopOrders(true);
  const [refreshing, setRefreshing] = useState(false);
  return (
    <Screen
      refreshing={refreshing || query.isRefetching}
      onRefresh={!DEMO_MODE ? () => {
        setRefreshing(true);
        query.refetch().finally(() => setRefreshing(false));
      } : undefined}>
      <AppHeader title={t('orders')} subtitle={t('shopHomeSub')} />
      {!DEMO_MODE && query.isLoading && orders.length === 0 ? (
        <><Notice tone="info" icon="cloud-outline">{t('serverWaking')}</Notice><SkeletonCard /></>
      ) : !DEMO_MODE && query.isError && orders.length === 0 ? (
        <ErrorState message={t('networkError')} onRetry={() => { void query.refetch(); }} />
      ) : orders.length === 0 ? (
        <EmptyState title={t('noOrders')} kind="basket" />
      ) : orders.map((order, i) => (
        <OrderCard key={order.id} index={i + 1} order={order}
          onPress={() => router.push(`/order/${order.id}`)} />
      ))}
    </Screen>
  );
}
