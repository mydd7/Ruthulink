import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText,
  AppHeader, Badge, Body, Card, ErrorState, Notice, PrimaryButton, Row,
  Screen, SecondaryButton, SectionTitle, TextField, ToggleRow,
  Caption, Banner, TicketCard, ProgressStepper, useTheme,
} from '@rythulink/ui';
import { useT, localiseTime } from '@rythulink/i18n';
import { orderBags, orderWeightKg, rupees } from '@rythulink/api';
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
  const order = useDelivery((s) => s.orders.find((o) => o.id === id));
  const progressMap = useDelivery((s) => s.progress);
  const updateOrder = useDelivery((s) => s.updateOrder);
  const setProgress = useDelivery((s) => s.setProgress);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [message, setMessage] = useState('');

  if (!order) {
    return (
      <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={() => router.replace('/home')} />}>
        <AppHeader title={t('tripOffers')} />
        <ErrorState message={t('errorGeneric')} onRetry={() => router.replace('/home')} />
      </Screen>
    );
  }

  const progress = progressFor(progressMap, order);
  const stage = progress.stage;
  const open = (url: string) => { Linking.openURL(url).catch(() => undefined); };

  const accept = () => {
    // Driver accepts before the farmer is asked to pay.
    updateOrder(order.id, { state: 'awaiting_payment', driverName: MY_DRIVER.name });
    setProgress(order.id, { stage: 'toShop' });
    void syncAction(`/orders/${order.id}/driver-accept`, 'POST');
  };
  const confirmBags = () => {
    // Shop enters the driver code; locally the trip moves out for delivery.
    updateOrder(order.id, { state: 'out_for_delivery' });
    setProgress(order.id, { stage: 'handover' });
  };
  const handover = () => {
    if (otp !== order.deliveryOtp) { setOtpError(t('wrongOtp')); return; }
    updateOrder(order.id, { state: 'delivered' });
    setProgress(order.id, { stage: 'done' });
    setMessage(t('thankYou'));
    void syncAction(`/orders/${order.id}/deliver`, 'POST', {
      otp,
      fee_received: progress.feeReceived,
    }).then((queued) => { if (queued) setMessage(t('queuedAction')); });
  };
  const report = (kind: 'damage' | 'farmer_unavailable') => {
    setProgress(order.id, { report: kind });
    setMessage(t('disputeSent'));
    void syncAction(`/orders/${order.id}/report`, 'POST', { kind });
  };

  const bottom = (() => {
    switch (stage) {
      case 'offer':
        return <PrimaryButton label={t('acceptTrip')} icon="check-circle-outline" onPress={accept} />;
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
        return <PrimaryButton label={t('confirmHandover')} icon="handshake-outline" onPress={handover} />;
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
          <Badge label={t('kmAway', { km: tripDistanceKm(order).toFixed(1) })} tone="amber" icon="map-marker-distance" />
        </Row>
      </AppHeader>
      {message ? <Notice tone="ok" icon="check-circle-outline">{message}</Notice> : null}

      <Card index={1}>
        <SectionTitle>{t('status')}</SectionTitle>
        <ProgressStepper steps={stageLabels} current={STAGES.indexOf(stage)} />
      </Card>

      <Card index={2}>
        <SectionTitle>{t('items')}</SectionTitle>
        {order.items.map((item) => (
          <Body key={item.productId}>{`${item.productName} × ${item.qty}`}</Body>
        ))}
        <Row>
          <Badge label={t('bags', { count: orderBags(order) })} tone="neutral" icon="package-variant-closed" />
          <Badge label={t('weightKg', { kg: orderWeightKg(order) })} tone="neutral" icon="weight-kilogram" />
          <Badge label={t('kmAway', { km: tripDistanceKm(order).toFixed(1) })} tone="neutral" icon="map-marker-distance" />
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
      <SecondaryButton
        label={`${t('call')}: ${order.farmerPhone}`} icon="phone-outline"
        onPress={() => open(`tel:${order.farmerPhone}`)}
      />

      {stage === 'offer' ? (
        <Banner index={3} icon="truck-check-outline" title={t('driverBeforePay')} />
      ) : null}

      {stage === 'toShop' || stage === 'bags' ? (
        <>
          <TicketCard title={t('showCodeAtShop')} code={order.pickupCode}
            hint={t('confirmBagCount', { count: orderBags(order) })} />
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
