import React from 'react';
import { Card, Notice, PrimaryButton, SecondaryButton, SectionTitle } from '@rythulink/ui';
import { useT, type TranslationKey } from '@rythulink/i18n';
import { rupees, type Order } from '@rythulink/api';

/** Which line the farmer reads for each step of getting money back (#710). */
export function refundTextKey(order: Pick<Order, 'refundStatus' | 'refundMethod'>): TranslationKey | null {
  switch (order.refundStatus) {
    case 'due': return 'refundDueFarmer';
    case 'given': return order.refundMethod === 'cash' ? 'refundGivenFarmerCash' : 'refundGivenFarmerUpi';
    case 'received': return 'refundReceivedFarmer';
    case 'not_received': return 'refundNotReceivedFarmer';
    default: return null;
  }
}

/** Money the shop has to give back: what is owed, and whether it came. */
export function RefundCard({ order, busy, onAnswer }: {
  order: Pick<Order, 'refundStatus' | 'refundMethod' | 'refundPaise' | 'itemTotalPaise'>;
  busy: boolean; onAnswer: (received: boolean) => void;
}) {
  const { t } = useT();
  const key = refundTextKey(order);
  if (!key) return null;
  const done = order.refundStatus === 'received';
  return (
    <Card index={1}>
      <SectionTitle>{t('refundTitleFarmer')}</SectionTitle>
      <Notice tone={done ? 'ok' : 'warn'} icon={done ? 'check-circle-outline' : 'cash-refund'}>
        {t(key, { amount: rupees(order.refundPaise ?? order.itemTotalPaise) })}
      </Notice>
      {done ? null : (
        <PrimaryButton label={t('refundYes')} icon="cash-check" disabled={busy} onPress={() => onAnswer(true)} />
      )}
      {order.refundStatus === 'given' ? (
        <SecondaryButton label={t('refundNo')} icon="clock-alert-outline" disabled={busy}
          onPress={() => onAnswer(false)} />
      ) : null}
    </Card>
  );
}
