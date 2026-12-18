import React from 'react';
import { View } from 'react-native';
import { Badge, Body, Card, Caption, Icon, PulseDot, Row, Title, tokens, useTheme } from '@rythulink/ui';
import { useT, localiseTime } from '@rythulink/i18n';
import { orderBags, orderWeightKg, type Order } from '@rythulink/api';
import { money, stateKey, stateTone } from './lib';
import { minutesLeft, needsShopAction, nextStepKey } from './orders';

/** One order in a list. Pure (no router/native imports) so it is unit-testable. */
export function OrderCard({ order, onPress, index }: {
  order: Order; onPress?: () => void; index?: number;
}) {
  const { t, lang } = useT();
  const theme = useTheme();
  const isNew = order.state === 'requested';
  const step = nextStepKey(order);
  const acceptMins = isNew ? minutesLeft(order.shopDeadline) : null;
  return (
    <Card onPress={onPress} {...(index !== undefined ? { index } : {})}
      style={isNew ? { borderColor: theme.accent, borderWidth: 2 } : undefined}>
      <Row>
        <View style={{
          width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
          backgroundColor: theme.tint,
        }}>
          <Icon name={order.fulfilment === 'delivery' ? 'truck-delivery-outline' : 'storefront-outline'}
            size={26} color={theme.tintInk} />
        </View>
        <View style={{ flex: 1 }}>
          <Title>{order.farmerName || t('farmer')}</Title>
          <Caption>{`${order.villageName} • ${localiseTime(lang, order.createdAt)}`}</Caption>
        </View>
        {isNew ? <PulseDot /> : null}
      </Row>
      <Body>{order.items.map((i) => `${i.productName} × ${i.qty}`).join(', ')}</Body>
      {step ? (
        <Row>
          <Icon name={needsShopAction(order) ? 'arrow-right-circle' : 'timer-sand'} size={18}
            color={needsShopAction(order) ? theme.accent : tokens.muted} />
          <View style={{ flex: 1 }}>
            <Body bold={needsShopAction(order)}>{t(step)}</Body>
          </View>
          {acceptMins !== null ? (
            <Badge label={acceptMins > 0 ? t('minutesLeft', { minutes: acceptMins }) : t('timeUp')}
              tone={acceptMins > 10 ? 'neutral' : 'danger'} icon="timer-outline" />
          ) : null}
        </Row>
      ) : null}
      <Row>
        <Badge label={t(stateKey[order.state])} tone={stateTone(order.state)} icon="clock-outline" />
        <Badge label={order.fulfilment === 'delivery' ? t('delivery') : t('pickup')}
          tone="neutral" icon={order.fulfilment === 'delivery' ? 'truck-delivery-outline' : 'storefront-outline'} />
        <Badge label={`${t('bags', { count: orderBags(order) })} • ${t('weightKg', { kg: orderWeightKg(order) })}`}
          tone="neutral" icon="package-variant-closed" />
        <View style={{ flex: 1 }} />
        <Title>{money(order.itemTotalPaise)}</Title>
      </Row>
    </Card>
  );
}
