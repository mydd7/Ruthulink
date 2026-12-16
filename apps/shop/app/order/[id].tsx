import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AppHeader, Badge, Body, Card, ErrorState, Notice, PrimaryButton, Row,
  Screen, SecondaryButton, SectionTitle, TextField, Title, Caption,
  Banner, PulseDot, tokens,
} from '@rythulink/ui';
import { useT, localiseTime } from '@rythulink/i18n';
import { orderBags, orderWeightKg, type OrderState } from '@rythulink/api';
import {
  money, MY_SHOP, pickPhoto, stateKey, stateTone, syncAction,
} from '../../src/lib';
import { useShop } from '../../src/store';

export default function OrderDetail() {
  const { t, lang } = useT();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const order = useShop((s) => s.orders.find((o) => o.id === id));
  const updateOrder = useShop((s) => s.updateOrder);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [billPhoto, setBillPhoto] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  if (!order) {
    return (
      <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={() => router.replace('/orders')} />}>
        <AppHeader title={t('orders')} />
        <ErrorState message={t('errorGeneric')} onRetry={() => router.replace('/orders')} />
      </Screen>
    );
  }

  const move = (state: OrderState, path: string, body?: unknown, patch?: object) => {
    updateOrder(order.id, { state, ...patch });
    setMessage(t('saved'));
    void syncAction(path, 'POST', body).then((queued) => {
      if (queued) setMessage(t('queuedAction'));
    });
  };

  const accept = () => move(
    order.fulfilment === 'delivery' ? 'awaiting_driver' : 'awaiting_payment',
    `/orders/${order.id}/accept`,
  );
  const reject = () => {
    if (!rejectReason.trim()) { setRejectError(t('requiredField')); return; }
    move('rejected', `/orders/${order.id}/reject`, { reason: rejectReason }, { rejectReason });
  };
  const confirmHandover = () => {
    if (code !== order.pickupCode) { setCodeError(t('wrongOtp')); return; }
    move(
      order.fulfilment === 'delivery' ? 'out_for_delivery' : 'collected',
      `/orders/${order.id}/collect`,
      { code },
    );
  };

  const bottom = (() => {
    switch (order.state) {
      case 'requested':
      case 'accepted':
        return <PrimaryButton label={t('acceptOrder')} icon="check-circle-outline" onPress={accept} />;
      case 'awaiting_payment':
        return (
          <PrimaryButton
            label={t('confirmPayment')} icon="cash-check"
            onPress={() => move('paid', `/orders/${order.id}/confirm-payment`)}
          />
        );
      case 'paid':
        return (
          <PrimaryButton
            label={t('markReady')} icon="package-variant-closed-check"
            onPress={() => move('ready', `/orders/${order.id}/ready`, { bill_photo_url: billPhoto ?? undefined })}
          />
        );
      case 'ready':
        return <PrimaryButton label={t('confirmHandover')} icon="handshake-outline" onPress={confirmHandover} />;
      default:
        return <PrimaryButton label={t('orders')} icon="receipt-text-outline" onPress={() => router.replace('/orders')} />;
    }
  })();

  return (
    <Screen bottom={bottom}>
      <AppHeader eyebrow={`${order.villageName} · ${localiseTime(lang, order.createdAt)}`}
        title={t('viewOrder')} subtitle={order.farmerName}>
        <Row>
          {order.state === 'requested' ? <PulseDot /> : null}
          <Badge label={t(stateKey[order.state])} tone={stateTone(order.state)} icon="clock-outline" />
          <Badge label={order.fulfilment === 'delivery' ? t('delivery') : t('pickup')}
            tone="amber" icon={order.fulfilment === 'delivery' ? 'truck-delivery-outline' : 'storefront-outline'} />
        </Row>
      </AppHeader>
      {message ? <Notice tone="ok" icon="check-circle-outline">{message}</Notice> : null}
      <Card index={1}>
        <SectionTitle>{t('billDetails')}</SectionTitle>
        {order.items.map((item) => (
          <Row key={item.productId}>
            <View style={{ flex: 1 }}><Body>{`${item.productName} × ${item.qty}`}</Body></View>
            <Body bold>{money(item.pricePaise * item.qty)}</Body>
          </Row>
        ))}
        <View style={{ borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: tokens.borderStrong, marginVertical: 4 }} />
        <Row>
          <View style={{ flex: 1 }}><Title>{t('total')}</Title></View>
          <Title>{money(order.itemTotalPaise)}</Title>
        </Row>
        <Row>
          <Badge label={`${t('bags', { count: orderBags(order) })} • ${t('weightKg', { kg: orderWeightKg(order) })}`}
            tone="neutral" icon="package-variant-closed" />
          {order.deliveryFeePaise > 0 ? (
            <Badge label={t('feePaidToDriver', { fee: Math.round(order.deliveryFeePaise / 100) })}
              tone="amber" icon="truck-delivery-outline" />
          ) : null}
        </Row>
        <Caption>{`${t('village')}: ${order.villageName}`}</Caption>
        {order.address ? <Caption>{`${t('address')}: ${order.address}`}</Caption> : null}
        {order.paymentMethod ? (
          <Caption>{order.paymentMethod === 'upi' ? t('payUpi') : t('payCash')}</Caption>
        ) : null}
        {order.rejectReason ? <Caption>{`${t('rejectReason')}: ${order.rejectReason}`}</Caption> : null}
      </Card>
      <SecondaryButton
        label={`${t('call')}: ${order.farmerPhone}`} icon="phone-outline"
        onPress={() => { Linking.openURL(`tel:${order.farmerPhone}`).catch(() => undefined); }}
      />

      {order.state === 'requested' ? (
        <Card index={2}>
          <TextField
            label={t('rejectReason')} icon="close-circle-outline"
            value={rejectReason}
            onChangeText={setRejectReason}
            error={rejectError || undefined}
          />
          <SecondaryButton label={t('rejectOrder')} icon="close" danger onPress={reject} />
        </Card>
      ) : null}

      {order.state === 'awaiting_driver' ? (
        <Banner index={2} icon="truck-check-outline" title={t('driverBeforePay')} />
      ) : null}

      {order.state === 'awaiting_payment' ? (
        <Card index={2}>
          <Notice icon="clock-outline">{t('payWithin', { minutes: 60 })}</Notice>
          <Body muted>{t('shopUpiId', { upi: MY_SHOP.upiId })}</Body>
        </Card>
      ) : null}

      {order.state === 'paid' ? (
        <Card index={2}>
          <Notice tone="info" icon="camera-outline">{t('cameraReason')}</Notice>
          <SecondaryButton
            label={t('uploadBill')} icon="camera-outline"
            onPress={() => { void pickPhoto().then(setBillPhoto); }}
          />
          {billPhoto ? <Body muted>{`${t('billPhoto')}: ${billPhoto}`}</Body> : null}
        </Card>
      ) : null}

      {order.state === 'ready' ? (
        <Card index={2}>
          <TextField
            label={t('enterPickupCode')} icon="key-outline"
            value={code}
            onChangeText={setCode}
            placeholder={t('enterCode')}
            keyboardType="numeric"
            maxLength={6}
            error={codeError || undefined}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
