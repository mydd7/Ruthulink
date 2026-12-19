import React from 'react';
import { View } from 'react-native';
import { AppText,
  Badge, Body, Card, Caption, Icon, PrimaryButton, PulseDot, Row, Title, useTheme,
} from '@rythulink/ui';
import { useT, localiseTime } from '@rythulink/i18n';
import { orderBags, orderWeightKg, rupees, type Order } from '@rythulink/api';
import { minutesUntil, stateKey, stateTone, tripDistanceKm, type OfferBatch } from './lib';

/** One trip offer / past trip. Pure (no router/native imports) so it is unit-testable. */
export function TripCard({ order, onPress, onAccept, index }: {
  order: Order;
  onPress?: () => void;
  onAccept?: () => void;
  index?: number;
}) {
  const { t, lang } = useT();
  const theme = useTheme();
  const isOffer = order.state === 'awaiting_driver' || order.state === 'requested';
  // After driver_deadline the farmer is offered pickup or cancel, so the offer may go.
  const offerMin = isOffer && order.state === 'awaiting_driver' ? minutesUntil(order.driverDeadline) : null;
  return (
    <Card onPress={onPress} {...(index !== undefined ? { index } : {})}
      style={onAccept ? { borderColor: theme.accent, borderWidth: 2 } : undefined}>
      <Row>
        <View style={{
          width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
          backgroundColor: theme.tint,
        }}>
          <Icon name="truck-delivery-outline" size={28} color={theme.tintInk} />
        </View>
        <View style={{ flex: 1 }}>
          <Title>{order.shopName || t('shop')}</Title>
          <Caption>{`${t('village')}: ${order.villageName} • ${localiseTime(lang, order.createdAt)}`}</Caption>
        </View>
        {isOffer && onAccept ? <PulseDot /> : null}
      </Row>
      <Body>{order.items.map((i) => `${i.productName} × ${i.qty}`).join(', ')}</Body>
      <Row>
        <Badge label={t(stateKey[order.state])} tone={stateTone(order.state)} icon="clock-outline" />
        <Badge label={t('bags', { count: orderBags(order) })} tone="neutral" icon="package-variant-closed" />
        <Badge label={t('weightKg', { kg: orderWeightKg(order) })} tone="neutral" icon="weight-kilogram" />
        {offerMin !== null ? (
          <Badge label={offerMin > 0 ? t('offerOpenFor', { min: offerMin }) : t('offerClosing')}
            tone={offerMin <= 5 ? 'warn' : 'neutral'} icon="timer-sand" />
        ) : null}
        {tripDistanceKm(order) > 0 ? (
          <Badge label={t('kmAway', { km: tripDistanceKm(order).toFixed(1) })} tone="neutral" icon="map-marker-distance" />
        ) : null}
      </Row>
      <Row>
        <View style={{ flex: 1 }}>
          <AppText style={{ fontSize: 26, fontWeight: '800', color: theme.accent, lineHeight: 34 }}>
            {t('tripFee', { fee: rupees(order.deliveryFeePaise) })}
          </AppText>
          <Caption>{t('deliveryFeeNote')}</Caption>
        </View>
      </Row>
      {onAccept && order.capacityFits === false ? (
        <Badge label={t('tooHeavyForVehicle')} tone="danger" icon="alert-outline" />
      ) : null}
      {onAccept ? (
        <PrimaryButton label={order.capacityFits === false ? t('tooHeavyForVehicle') : t('acceptTrip')}
          icon="check-circle-outline" disabled={order.capacityFits === false} onPress={onAccept} />
      ) : null}
    </Card>
  );
}

/** #41: several offers from one shop, with one button when they fit together. */
export function BatchCard({ batch, onAcceptAll, index }: {
  batch: OfferBatch;
  onAcceptAll: () => void;
  index?: number;
}) {
  const { t } = useT();
  const theme = useTheme();
  return (
    <Card {...(index !== undefined ? { index } : {})} style={{ borderColor: theme.accent, borderWidth: 2 }}>
      <Row>
        <Icon name="package-variant" size={28} color={theme.tintInk} />
        <View style={{ flex: 1 }}>
          <Title>{t('batchTitle', { count: batch.orders.length, shop: batch.shopName || t('shop') })}</Title>
          {batch.freeKg !== null ? (
            <Caption>{t('batchLoad', { kg: batch.weightKg, free: Math.round(batch.freeKg) })}</Caption>
          ) : (
            <Caption>{t('weightKg', { kg: batch.weightKg })}</Caption>
          )}
        </View>
      </Row>
      <Body>{batch.orders.map((o) => o.villageName).filter(Boolean).join(', ')}</Body>
      {batch.fits ? (
        <PrimaryButton label={t('acceptTogether', { count: batch.orders.length })}
          icon="check-all" onPress={onAcceptAll} />
      ) : (
        <Caption>{t('batchTooHeavy')}</Caption>
      )}
    </Card>
  );
}
