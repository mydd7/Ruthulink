import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, EmptyState, PrimaryButton, Screen, SectionTitle, StatCard, FadeInView,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { rupees } from '@rythulink/api';
import { OrderCard } from '../src/components';
import { PAST_STATES, useShop } from '../src/store';

export default function History() {
  const { t } = useT();
  const router = useRouter();
  const orders = useShop((s) => s.orders);
  const past = orders.filter((o) => (PAST_STATES as readonly string[]).includes(o.state));
  const completed = past.filter((o) => o.state === 'collected' || o.state === 'delivered');
  const amountPaise = completed.reduce((sum, o) => sum + o.itemTotalPaise, 0);
  return (
    <Screen>
      <AppHeader title={t('history')} subtitle={t('salesSummary')} />
      <FadeInView index={1}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatCard index={1} icon="cash-multiple" pastel={0}
            value={`₹${rupees(amountPaise)}`} label={t('statSalesToday')} />
          <StatCard index={2} icon="receipt-text-check-outline" pastel={3}
            value={String(completed.length)} label={t('orders')} sub={t('todaySales', { orders: completed.length, amount: rupees(amountPaise) })} />
        </View>
      </FadeInView>
      <SectionTitle>{t('orderHistory')}</SectionTitle>
      {past.length === 0 ? (
        <EmptyState title={t('noOrders')} kind="basket" />
      ) : past.map((order, i) => (
        <OrderCard key={order.id} index={i + 2} order={order}
          onPress={() => router.push(`/order/${order.id}`)} />
      ))}
    </Screen>
  );
}
