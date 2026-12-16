import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, EmptyState, Screen, SectionTitle, StatCard,
  FadeInView, Body, BarChart, Card, SectionHeader, useTheme,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { rupees } from '@rythulink/api';
import { TripCard } from '../src/components';
import { useDelivery } from '../src/store';

export default function History() {
  const { t } = useT();
  const router = useRouter();
  const orders = useDelivery((s) => s.orders);
  const past = orders.filter((o) => o.state === 'delivered' || o.state === 'cancelled' || o.state === 'disputed');
  const delivered = past.filter((o) => o.state === 'delivered');
  const theme = useTheme();
  const earningsPaise = delivered.reduce((sum, o) => sum + o.deliveryFeePaise, 0);
  return (
    <Screen>
      <AppHeader title={t('tripHistory')} subtitle={t('deliveryHomeSub')} />
      <SectionTitle>{t('earnings')}</SectionTitle>
      <FadeInView index={1}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatCard index={1} icon="cash-multiple" pastel={2}
            value={`₹${rupees(earningsPaise)}`} label={t('statEarnedToday')}
            sub={t('todayEarnings', { trips: delivered.length, amount: rupees(earningsPaise) })} />
          <StatCard index={2} icon="truck-check-outline" pastel={0}
            value={String(delivered.length)} label={t('statTripsToday')} />
        </View>
      </FadeInView>
      <Card index={2}>
        <SectionHeader title={t('last7DaysEarnings')} />
        <BarChart
          color={theme.accent}
          data={[200, 350, 150, 400, 300, 450].map((v, i) => ({
            label: t((['dayThu', 'dayFri', 'daySat', 'daySun', 'dayMon', 'dayTue'] as const)[i]!),
            value: v, display: `₹${v}`,
          })).concat([{
            label: t('todayShort'),
            value: Math.max(100, Math.round(earningsPaise / 100)),
            display: `₹${Math.max(100, Math.round(earningsPaise / 100))}`,
          }])}
        />
      </Card>
      <Body muted>{t('deliveryFeeNote')}</Body>
      {past.length === 0 ? (
        <EmptyState title={t('noTrips')} kind="truck" />
      ) : past.map((order, i) => (
        <TripCard key={order.id} index={i + 2} order={order}
          onPress={() => router.push(`/trip/${order.id}`)} />
      ))}
    </Screen>
  );
}
