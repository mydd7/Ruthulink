import React from 'react';
import { Body, Card, Notice, PrimaryButton, SecondaryButton, Title } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { refundOpen, rupees, type Order } from '@rythulink/api';

/** Money the shop has to give back to the farmer, outside the app (#710). */
export function ShopRefundCard({ order, busy, onGiven }: {
  order: Pick<Order, 'refundStatus' | 'refundPaise' | 'itemTotalPaise'>;
  busy: boolean; onGiven: (method: 'upi' | 'cash') => void;
}) {
  const { t } = useT();
  if (!order.refundStatus) return null;
  const amount = rupees(order.refundPaise ?? order.itemTotalPaise);
  if (!refundOpen(order)) {
    return (
      <Notice tone={order.refundStatus === 'received' ? 'ok' : 'info'}
        icon={order.refundStatus === 'received' ? 'check-circle-outline' : 'clock-outline'}>
        {t(order.refundStatus === 'received' ? 'refundDoneShop' : 'refundWaitFarmer', { amount })}
      </Notice>
    );
  }
  return (
    <Card index={1}>
      <Title>{t('refundTitleShop', { amount })}</Title>
      {order.refundStatus === 'not_received' ? (
        <Notice tone="warn" icon="alert-circle-outline">{t('refundNotReceivedShop', { amount })}</Notice>
      ) : null}
      <Body muted>{t('refundHowShop')}</Body>
      <PrimaryButton label={t('refundGivenUpi')} icon="cellphone-check" disabled={busy} onPress={() => onGiven('upi')} />
      <SecondaryButton label={t('refundGivenCash')} icon="cash" disabled={busy} onPress={() => onGiven('cash')} />
    </Card>
  );
}
