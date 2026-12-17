import React, { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  AppHeader, Badge, Body, Card, ErrorState, Notice, PrimaryButton, Row,
  Screen, SecondaryButton, SectionTitle, SkeletonCard, TextField, Title,
  Caption, Banner, PulseDot, tokens,
} from '@rythulink/ui';
import { useT, localiseTime } from '@rythulink/i18n';
import {
  DEMO_MODE, fetchOrder, orderBags, orderWeightKg, useSession, type OrderState,
} from '@rythulink/api';
import {
  money, MY_SHOP, pickPhoto, stateKey, stateTone, syncAction,
} from '../../src/lib';
import { useShop } from '../../src/store';

export default function OrderDetail() {
  const { t, lang } = useT();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const stored = useShop((s) => s.orders.find((o) => o.id === id));
  const updateOrder = useShop((s) => s.updateOrder);
  const setOrders = useShop((s) => s.setOrders);
  const allOrders = useShop((s) => s.orders);
  const loggedIn = useSession((s) => s.loggedIn);
  const isServerOrder = !DEMO_MODE && loggedIn
    && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(String(id ?? ''));
  const query = useQuery({
    queryKey: ['shop-order', id],
    enabled: isServerOrder,
    queryFn: () => fetchOrder(String(id)),
    refetchInterval: 20_000,
  });
  useEffect(() => {
    if (query.data && !allOrders.some((o) => o.id === query.data!.id)) {
      setOrders([query.data, ...allOrders]);
    } else if (query.data) {
      updateOrder(query.data.id, query.data);
    }
  }, [query.data]);
  const order = query.data ?? stored;
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [billPhoto, setBillPhoto] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  if (!order) {
    if (isServerOrder && query.isLoading) {
      return (
        <Screen>
          <Notice tone="info" icon="cloud-outline">{t('serverWaking')}</Notice>
          <SkeletonCard />
        </Screen>
      );
    }
    return (
      <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={() => router.replace('/orders')} />}>
        <AppHeader title={t('orders')} />
        <ErrorState
          message={isServerOrder && query.isError ? t('networkError') : t('orderNotFound')}
          onRetry={isServerOrder && query.isError ? () => { void query.refetch(); } : undefined} />
      </Screen>
    );
  }

  const move = (state: OrderState, path: string, body?: unknown, patch?: object, onError?: () => void) => {
    if (busyRef.current) return; // double-tap guard
    busyRef.current = true;
    setBusy(true);
    const previous = { state: order.state, rejectReason: order.rejectReason };
    updateOrder(order.id, { state, ...patch });
    void syncAction(path, 'POST', body).then((result) => {
      busyRef.current = false;
      setBusy(false);
      if (result === 'error') {
        // Server rejected (wrong state/code): revert, don't look done.
        updateOrder(order.id, previous);
        if (onError) onError();
        else setMessage(t('errorGeneric'));
      } else {
        setMessage(result === 'queued' ? t('queuedAction') : t('saved'));
        if (result === 'ok') void query.refetch();
      }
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
    // Viewer-aware serializer: shops never receive pickup_code, so in live
    // mode the server /collect response is the only code check. Demo
    // orders carry the code locally.
    const entered = code.trim();
    if (!entered || (DEMO_MODE && entered !== order.pickupCode)) {
      setCodeError(t('wrongOtp'));
      return;
    }
    setCodeError('');
    move(
      order.fulfilment === 'delivery' ? 'out_for_delivery' : 'collected',
      `/orders/${order.id}/collect`,
      { code: entered },
      undefined,
      () => setCodeError(t('wrongOtp')),
    );
  };

  const bottom = (() => {
    switch (order.state) {
      case 'requested':
      case 'accepted':
        return <PrimaryButton label={busy ? t('loading') : t('acceptOrder')} icon="check-circle-outline" disabled={busy} onPress={accept} />;
      case 'awaiting_payment':
        return (
          <PrimaryButton
            label={busy ? t('loading') : t('confirmPayment')} icon="cash-check" disabled={busy}
            onPress={() => move('paid', `/orders/${order.id}/confirm-payment`)}
          />
        );
      case 'paid':
        return (
          <PrimaryButton
            label={busy ? t('loading') : t('markReady')} icon="package-variant-closed-check" disabled={busy}
            onPress={() => move('ready', `/orders/${order.id}/ready`, { bill_photo_url: billPhoto ?? undefined })}
          />
        );
      case 'ready':
        return <PrimaryButton label={busy ? t('loading') : t('confirmHandover')} icon="handshake-outline" disabled={busy} onPress={confirmHandover} />;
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
        {order.items.map((item, n) => (
          <Row key={`${item.productId}-${n}`}>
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
      {order.farmerPhone ? (
        <SecondaryButton
          label={`${t('call')}: ${order.farmerPhone}`} icon="phone-outline"
          onPress={() => { Linking.openURL(`tel:${order.farmerPhone}`).catch(() => undefined); }}
        />
      ) : null}

      {order.state === 'requested' ? (
        <Card index={2}>
          <TextField
            label={t('rejectReason')} icon="close-circle-outline"
            value={rejectReason}
            onChangeText={setRejectReason}
            error={rejectError || undefined}
          />
          <SecondaryButton label={t('rejectOrder')} icon="close" danger disabled={busy} onPress={reject} />
        </Card>
      ) : null}

      {order.state === 'awaiting_driver' ? (
        <Banner index={2} icon="truck-check-outline" title={t('driverBeforePay')} />
      ) : null}

      {order.state === 'awaiting_payment' ? (
        <Card index={2}>
          <Notice icon="clock-outline">{t('payWithin', { minutes: 60 })}</Notice>
          {(order.shopUpiId || (DEMO_MODE ? MY_SHOP.upiId : '')) ? (
            <Body muted>{t('shopUpiId', { upi: order.shopUpiId || MY_SHOP.upiId })}</Body>
          ) : null}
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
