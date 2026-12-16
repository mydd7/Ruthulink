import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  Screen, AppHeader, Card, Title, Body, SectionTitle, Badge, Notice,
  PrimaryButton, SecondaryButton, TextField, Row, Chip, Caption,
  ProgressStepper, TicketCard, Banner, PulseDot, RouteArt, useTheme,
} from '@rythulink/ui';
import { useT, localiseTime, type TranslationKey } from '@rythulink/i18n';
import { demoShops, rupees, type OrderState } from '@rythulink/api';
import { useFarmer } from '../../src/store';

const FLOW: OrderState[] = ['requested', 'accepted', 'awaiting_driver', 'awaiting_payment', 'paid', 'ready', 'out_for_delivery', 'delivered'];

export default function OrderPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useT();
  const router = useRouter();
  const theme = useTheme();
  const orders = useFarmer((s) => s.orders);
  const updateOrder = useFarmer((s) => s.updateOrder);
  const order = orders.find((o) => o.id === id) ?? orders[0]!;
  const shop = demoShops.find((s) => s.id === order.shopId) ?? demoShops[0]!;
  const [stars, setStars] = useState(5);
  const [report, setReport] = useState('');
  const [notice, setNotice] = useState('');

  // Live updates: poll order state (push also sent by backend on each change).
  useQuery({ queryKey: ['order', order.id], queryFn: async () => order, refetchInterval: 5000 });

  const flow = order.fulfilment === 'pickup'
    ? FLOW.filter((s) => s !== 'awaiting_driver' && s !== 'out_for_delivery')
    : FLOW;
  const idx = flow.indexOf(order.state === 'collected' ? 'delivered' : order.state);
  const live = idx >= 0 && idx < flow.length - 1;

  return (
    <Screen bottom={<PrimaryButton label={t('orders')} icon="receipt-text-outline" onPress={() => router.push('/orders')} />}>
      <AppHeader eyebrow={`${order.shopName} · ${localiseTime(lang, order.createdAt)}`}
        title={t('orderTracking')} subtitle={t(`state_${order.state}` as TranslationKey)}>
        <Row>
          {live ? <PulseDot /> : null}
          <Badge label={t(`state_${order.state}` as TranslationKey)} tone="amber" icon="truck-delivery-outline" />
        </Row>
      </AppHeader>

      {order.state === 'awaiting_driver' ? (
        <Banner index={1} icon="truck-check-outline" title={t('driverBeforePay')}
          subtitle={t('driverTimeoutOffer')} />
      ) : null}

      {order.fulfilment === 'delivery' ? (
        <Card index={1}>
          <RouteArt
            shopLabel={order.shopName}
            villageLabel={order.villageName}
            accent={theme.accent}
            live={live}
            progress={idx >= 0 ? Math.min(0.92, 0.12 + (idx / Math.max(1, flow.length - 1)) * 0.8) : 0.12}
          />
        </Card>
      ) : null}

      <Card index={1}>
        <SectionTitle>{t('status')}</SectionTitle>
        {idx >= 0
          ? <ProgressStepper steps={flow.map((s) => t(`state_${s}` as TranslationKey))} current={idx} />
          : <Body>{t(`state_${order.state}` as TranslationKey)}</Body>}
      </Card>

      <Card index={2}>
        <SectionTitle>{t('items')}</SectionTitle>
        {order.items.map((i) => (
          <Row key={i.productId}>
            <View style={{ flex: 1 }}><Body>{i.productName} × {i.qty}</Body></View>
            <Body bold>₹{rupees(i.pricePaise * i.qty)}</Body>
          </Row>
        ))}
        <Row>
          <View style={{ flex: 1 }}><Title>{t('itemTotal')}</Title></View>
          <Title>₹{rupees(order.itemTotalPaise)}</Title>
        </Row>
        {order.deliveryFeePaise ? (
          <Caption>{t('feePaidToDriver', { fee: rupees(order.deliveryFeePaise) })} · {t('deliveryFeeNote')}</Caption>
        ) : null}
      </Card>

      {order.state === 'awaiting_driver' ? (
        <Card index={3}>
          <Body>{t('driverTimeoutOffer')}</Body>
          <SecondaryButton label={t('switchToPickup')} icon="storefront-outline"
            onPress={() => updateOrder(order.id, { fulfilment: 'pickup', state: 'awaiting_payment', deliveryFeePaise: 0 })} />
          <SecondaryButton label={t('cancelOrder')} icon="close-circle-outline" danger
            onPress={() => updateOrder(order.id, { state: 'cancelled' })} />
        </Card>
      ) : null}

      {order.state === 'awaiting_payment' ? (
        <Card index={3}>
          <Title>{t('payNow')}</Title>
          <Notice tone="info" icon="clock-outline">{t('payWithin', { minutes: 60 })}</Notice>
          <Body>{t('shopUpiId', { upi: shop.upiId })}</Body>
          <PrimaryButton label={`${t('payUpi')} · ₹${rupees(order.itemTotalPaise)}`} icon="cellphone-check"
            onPress={() => updateOrder(order.id, { state: 'paid', paymentMethod: 'upi' })} />
          {order.fulfilment === 'pickup' ? (
            <SecondaryButton label={t('payCash')} icon="cash"
              onPress={() => updateOrder(order.id, { state: 'paid', paymentMethod: 'cash' })} />
          ) : null}
          <Body muted>{t('iHavePaid')} → {t('state_paid')}</Body>
        </Card>
      ) : null}

      {(order.state === 'ready' || order.state === 'paid') && order.fulfilment === 'pickup' ? (
        <TicketCard title={t('pickupCodeTitle')} code={order.pickupCode} hint={t('pickupCodeHint')} />
      ) : null}
      {(order.state === 'out_for_delivery' || order.state === 'ready') && order.fulfilment === 'delivery' ? (
        <TicketCard title={t('deliveryOtpTitle')} code={order.deliveryOtp} hint={t('deliveryOtpHint')} />
      ) : null}

      {(order.state === 'delivered' || order.state === 'collected' || order.state === 'ready') ? (
        <Card index={4}>
          <SectionTitle>{t('rateTitle')}</SectionTitle>
          <Row>{[1, 2, 3, 4, 5].map((n) => (
            <Chip key={n} label={`${n} ★`} selected={stars === n} onPress={() => setStars(n)} />
          ))}</Row>
          <PrimaryButton label={t('rateSubmit')} icon="star-outline"
            onPress={() => { updateOrder(order.id, { rating: stars }); setNotice(t('thankYou')); }} />
        </Card>
      ) : null}

      <Card index={5}>
        <SectionTitle>{t('reportProblem')}</SectionTitle>
        <Body muted>{t('reportHint')}</Body>
        <TextField label={t('reportProblem')} icon="alert-circle-outline" value={report}
          onChangeText={setReport} placeholder={t('details')} />
        <SecondaryButton label={t('reportSubmit')} icon="send-outline" danger
          onPress={() => { updateOrder(order.id, { state: 'disputed', disputeReason: report }); setNotice(t('disputeSent')); }} />
      </Card>
      {notice ? <Notice tone="ok">{notice}</Notice> : null}
    </Screen>
  );
}
