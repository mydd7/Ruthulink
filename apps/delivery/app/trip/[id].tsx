import React, { useEffect, useRef, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText,
  AppHeader, Badge, Body, Card, ErrorState, Notice, PrimaryButton, Row,
  Screen, SecondaryButton, SectionTitle, SkeletonCard, TextField, ToggleRow,
  Caption, Banner, TicketCard, ProgressStepper, useTheme,
} from '@rythulink/ui';
import { useQuery } from '@tanstack/react-query';
import { useT, localiseTime } from '@rythulink/i18n';
import {
  DEMO_MODE, fetchOrder, orderBags, orderWeightKg, rupees, useSession,
} from '@rythulink/api';
import {
  mapsUrl, money, MY_DRIVER, stateKey, stateTone, syncAction, tripDistanceKm,
} from '../../src/lib';
import { progressFor, useDelivery } from '../../src/store';

const STAGES = ['offer', 'toShop', 'bags', 'handover', 'done'] as const;

export default function Trip() {
  const { t, lang } = useT();
  const theme = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const stored = useDelivery((s) => s.orders.find((o) => o.id === id));
  const progressMap = useDelivery((s) => s.progress);
  const updateOrder = useDelivery((s) => s.updateOrder);
  const setOrders = useDelivery((s) => s.setOrders);
  const allOrders = useDelivery((s) => s.orders);
  const setProgress = useDelivery((s) => s.setProgress);
  const driverName = useDelivery((s) => s.driverName);
  const sessionName = useSession((s) => s.name);
  const loggedIn = useSession((s) => s.loggedIn);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const isServerOrder = !DEMO_MODE && loggedIn
    && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(String(id ?? ''));
  const query = useQuery({
    queryKey: ['driver-trip', id],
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
      <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={() => router.replace('/home')} />}>
        <AppHeader title={t('tripOffers')} />
        <ErrorState
          message={isServerOrder && query.isError ? t('networkError') : t('orderNotFound')}
          onRetry={isServerOrder && query.isError ? () => { void query.refetch(); } : undefined} />
      </Screen>
    );
  }

  const progress = progressFor(progressMap, order);
  const stage = progress.stage;
  const open = (url: string) => { Linking.openURL(url).catch(() => undefined); };

  const runSync = (
    path: string,
    body: unknown,
    revert: () => void,
    onOk?: () => void,
  ) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    void syncAction(path, 'POST', body).then((result) => {
      busyRef.current = false;
      setBusy(false);
      if (result === 'error') {
        revert();
        setMessage(t('errorGeneric'));
        void query.refetch();
      } else if (result === 'queued') {
        setMessage(t('queuedAction'));
      } else {
        onOk?.();
        void query.refetch();
      }
    });
  };

  const accept = () => {
    if (busyRef.current) return;
    const name = driverName || sessionName || (DEMO_MODE ? MY_DRIVER.name : '');
    updateOrder(order.id, { state: 'awaiting_payment', driverName: name });
    setProgress(order.id, { stage: 'toShop' });
    runSync(`/orders/${order.id}/driver-accept`, undefined, () => {
      updateOrder(order.id, { state: 'awaiting_driver', driverName: undefined });
      setProgress(order.id, { stage: 'offer' });
    });
  };
  const confirmBags = () => {
    // Shop enters the driver code; locally the trip moves out for delivery.
    updateOrder(order.id, { state: 'out_for_delivery' });
    setProgress(order.id, { stage: 'handover' });
  };
  const handover = () => {
    if (busyRef.current) return;
    // Viewer-aware serializer: drivers never receive delivery_otp, so in
    // live mode the server /deliver response is the only OTP check (a 422
    // reverts below). Demo orders carry the code locally.
    const entered = otp.trim();
    if (!entered || (DEMO_MODE && entered !== order.deliveryOtp)) {
      setOtpError(t('wrongOtp'));
      return;
    }
    setOtpError('');
    updateOrder(order.id, { state: 'delivered' });
    setProgress(order.id, { stage: 'done' });
    runSync(`/orders/${order.id}/deliver`, {
      otp: entered,
      fee_received: progress.feeReceived,
    }, () => {
      updateOrder(order.id, { state: 'out_for_delivery' });
      setProgress(order.id, { stage: 'handover' });
      setOtpError(t('wrongOtp'));
    }, () => setMessage(t('thankYou')));
  };
  const report = (kind: 'damage' | 'farmer_unavailable') => {
    if (busyRef.current) return;
    setProgress(order.id, { report: kind });
    runSync(`/orders/${order.id}/report`, { kind },
      () => setProgress(order.id, { report: undefined }),
      () => setMessage(t('disputeSent')));
  };

  const bottom = (() => {
    switch (stage) {
      case 'offer':
        return <PrimaryButton label={busy ? t('loading') : t('acceptTrip')} icon="check-circle-outline" disabled={busy} onPress={accept} />;
      case 'toShop':
        return <PrimaryButton label={t('atShop')} icon="storefront-outline" onPress={() => setProgress(order.id, { stage: 'bags' })} />;
      case 'bags':
        return (
          <PrimaryButton
            label={t('confirmBagCount', { count: orderBags(order) })} icon="package-variant-closed-check"
            onPress={confirmBags}
          />
        );
      case 'handover':
        return <PrimaryButton label={busy ? t('loading') : t('confirmHandover')} icon="handshake-outline" disabled={busy} onPress={handover} />;
      default:
        return progress.feeReceived
          ? <PrimaryButton label={t('home')} icon="home-outline" onPress={() => router.replace('/home')} />
          : (
            <PrimaryButton
              label={t('markFeeReceived')} icon="cash-check"
              onPress={() => setProgress(order.id, { feeReceived: true })}
            />
          );
    }
  })();

  const stageLabels = [
    t('newTripOffer'), t('atShop'), t('confirmBagCount', { count: orderBags(order) }),
    t('handoverTitle'), t('state_delivered'),
  ];

  return (
    <Screen bottom={bottom}>
      <AppHeader eyebrow={`${order.villageName} · ${localiseTime(lang, order.createdAt)}`}
        title={t('tripOffers')} subtitle={order.shopName}>
        <Row>
          <Badge label={t(stateKey[order.state])} tone={stateTone(order.state)} icon="clock-outline" />
          {tripDistanceKm(order) > 0 ? (
            <Badge label={t('kmAway', { km: tripDistanceKm(order).toFixed(1) })} tone="amber" icon="map-marker-distance" />
          ) : null}
        </Row>
      </AppHeader>
      {message ? <Notice tone="ok" icon="check-circle-outline">{message}</Notice> : null}

      <Card index={1}>
        <SectionTitle>{t('status')}</SectionTitle>
        <ProgressStepper steps={stageLabels} current={STAGES.indexOf(stage)} />
      </Card>

      <Card index={2}>
        <SectionTitle>{t('items')}</SectionTitle>
        {order.items.map((item, n) => (
          <Body key={`${item.productId}-${n}`}>{`${item.productName} × ${item.qty}`}</Body>
        ))}
        <Row>
          <Badge label={t('bags', { count: orderBags(order) })} tone="neutral" icon="package-variant-closed" />
          <Badge label={t('weightKg', { kg: orderWeightKg(order) })} tone="neutral" icon="weight-kilogram" />
          {tripDistanceKm(order) > 0 ? (
            <Badge label={t('kmAway', { km: tripDistanceKm(order).toFixed(1) })} tone="neutral" icon="map-marker-distance" />
          ) : null}
        </Row>
        <Caption>{`${t('shop')}: ${order.shopName}`}</Caption>
        <Caption>{`${t('village')}: ${order.villageName}`}</Caption>
        <Caption>{`${t('farmer')}: ${order.farmerName}`}</Caption>
        {order.address ? <Caption>{`${t('address')}: ${order.address}`}</Caption> : null}
        <View>
          <AppText style={{ fontSize: 27, fontWeight: '800', color: theme.accent, lineHeight: 35 }}>
            {t('tripFee', { fee: rupees(order.deliveryFeePaise) })}
          </AppText>
          <Caption>{`${t('total')}: ${money(order.itemTotalPaise)} · ${t('deliveryFeeNote')}`}</Caption>
        </View>
      </Card>

      <SecondaryButton label={t('navigate')} icon="navigation-variant-outline" onPress={() => open(mapsUrl(order))} />
      {order.farmerPhone ? (
        <SecondaryButton
          label={`${t('call')}: ${order.farmerPhone}`} icon="phone-outline"
          onPress={() => open(`tel:${order.farmerPhone}`)}
        />
      ) : null}

      {stage === 'offer' ? (
        <Banner index={3} icon="truck-check-outline" title={t('driverBeforePay')} />
      ) : null}

      {stage === 'toShop' || stage === 'bags' ? (
        <>
          {order.pickupCode ? (
            <TicketCard title={t('showCodeAtShop')} code={order.pickupCode}
              hint={t('confirmBagCount', { count: orderBags(order) })} />
          ) : null}
          <Body muted>{t('confirmBagCount', { count: orderBags(order) })}</Body>
        </>
      ) : null}

      {stage === 'handover' ? (
        <Card index={3}>
          <SectionTitle>{t('handoverTitle')}</SectionTitle>
          <TextField
            label={t('enterFarmerOtp')} icon="key-outline"
            value={otp}
            onChangeText={setOtp}
            placeholder={t('otpPlaceholder')}
            keyboardType="numeric"
            maxLength={6}
            error={otpError || undefined}
          />
          <ToggleRow
            label={t('feeReceived')}
            value={progress.feeReceived}
            onChange={(feeReceived) => setProgress(order.id, { feeReceived })}
          />
          {!progress.feeReceived ? (
            <SecondaryButton
              label={t('markFeeReceived')} icon="cash-check"
              onPress={() => setProgress(order.id, { feeReceived: true })}
            />
          ) : null}
        </Card>
      ) : null}

      {stage === 'done' ? (
        <Card index={3}>
          <Notice tone="ok" icon="check-circle-outline">{t('state_delivered')}</Notice>
          <ToggleRow
            label={t('feeReceived')}
            value={progress.feeReceived}
            onChange={(feeReceived) => setProgress(order.id, { feeReceived })}
          />
        </Card>
      ) : null}

      {stage !== 'offer' && stage !== 'done' ? (
        <>
          <SecondaryButton label={t('reportDamage')} icon="alert-circle-outline" danger onPress={() => report('damage')} />
          <SecondaryButton
            label={t('farmerUnavailable')} icon="account-off-outline"
            danger
            onPress={() => report('farmer_unavailable')}
          />
        </>
      ) : null}
    </Screen>
  );
}
