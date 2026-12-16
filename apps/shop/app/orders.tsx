import React from 'react';
import { useRouter } from 'expo-router';
import { AppHeader, EmptyState, PrimaryButton, Screen } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { OrderCard } from '../src/components';
import { ACTIVE_STATES, useShop } from '../src/store';

export default function Orders() {
  const { t } = useT();
  const router = useRouter();
  const orders = useShop((s) => s.orders)
    .filter((o) => (ACTIVE_STATES as readonly string[]).includes(o.state));
  return (
    <Screen>
      <AppHeader title={t('orders')} subtitle={t('shopHomeSub')} />
      {orders.length === 0 ? (
        <EmptyState title={t('noOrders')} kind="basket" />
      ) : orders.map((order, i) => (
        <OrderCard key={order.id} index={i + 1} order={order}
          onPress={() => router.push(`/order/${order.id}`)} />
      ))}
    </Screen>
  );
}
