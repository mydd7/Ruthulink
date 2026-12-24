import type { Order } from '@rythulink/api';
import { canCancel, canCancelNotPaid, stopPolling, canDispute, canPay, nextCancelStep, orderStateBadge, payMinutesLeft, ratingSelection, slotLabelKey, TERMINAL_STATES } from './orderActions';

const o = (state: Order['state'], paymentDeclared = false) => ({ state, paymentDeclared });

describe('farmer order actions match the server', () => {
  it('cancel until payment is declared (#134)', () => {
    for (const s of ['requested', 'accepted', 'awaiting_driver', 'awaiting_payment'] as const) {
      expect(canCancel(o(s))).toBe(true);
    }
    expect(canCancel(o('awaiting_payment', true))).toBe(false);
    for (const s of ['paid', 'ready', 'out_for_delivery', 'delivered', 'rejected'] as const) {
      expect(canCancel(o(s))).toBe(false);
    }
  });

  it('report a problem once paid, including when the shop never confirmed (#135)', () => {
    expect(canDispute(o('awaiting_payment', true))).toBe(true);
    expect(canDispute(o('awaiting_payment'))).toBe(false);
    for (const s of ['paid', 'ready', 'collected', 'out_for_delivery', 'delivered', 'returning', 'returned'] as const) {
      expect(canDispute(o(s))).toBe(true);
    }
    expect(canDispute(o('requested'))).toBe(false);
    expect(canDispute(o('disputed'))).toBe(false);
  });

  it('pay time left comes from the server deadline (#136)', () => {
    const now = Date.parse('2026-12-20T10:00:00Z');
    expect(payMinutesLeft({ paymentDeadline: '2026-12-20T10:12:30Z' }, now)).toBe(13);
    expect(payMinutesLeft({ paymentDeadline: '2026-12-20T09:59:00Z' }, now)).toBe(0);
    expect(payMinutesLeft({}, now)).toBeNull();
    expect(payMinutesLeft({ paymentDeadline: 'not a date' }, now)).toBeNull();
  });


  it('no payment actions once the payment window has expired (#436)', () => {
    const now = Date.parse('2026-12-21T15:00:00Z');
    const base = { state: 'awaiting_payment' as const, paymentDeclared: false };
    expect(canPay({ ...base, paymentDeadline: '2026-12-21T15:30:00Z' }, now)).toBe(true);
    expect(canPay({ ...base, paymentDeadline: '2026-12-21T14:59:00Z' }, now)).toBe(false);
    expect(canPay({ ...base, paymentDeadline: '2026-12-21T15:00:00Z' }, now)).toBe(false);
    expect(canPay(base, now)).toBe(true);
    expect(canPay({ ...base, paymentDeclared: true, paymentDeadline: '2026-12-21T15:30:00Z' }, now)).toBe(false);
    expect(canPay({ state: 'paid', paymentDeclared: true }, now)).toBe(false);
  });

  it('stops polling a returned order', () => {
    expect(TERMINAL_STATES).toContain('returned');
  });

  it('chosen delivery slot shows on the farmer order screen (#155)', () => {
    expect(slotLabelKey({ fulfilment: 'delivery', deliverySlot: 'asap' })).toBe('slotAsap');
    expect(slotLabelKey({ fulfilment: 'delivery', deliverySlot: 'morning' })).toBe('slotMorning');
    expect(slotLabelKey({ fulfilment: 'delivery', deliverySlot: 'evening' })).toBe('slotEvening');
    expect(slotLabelKey({ fulfilment: 'delivery' })).toBeUndefined();
    // Pickup never shows a slot, even before a switch-to-pickup refetch.
    expect(slotLabelKey({ fulfilment: 'pickup', deliverySlot: 'evening' })).toBeUndefined();
    expect(slotLabelKey({ fulfilment: 'pickup' })).toBeUndefined();
  });
});

describe('farmer order state badge (#337)', () => {
  it('tone follows state, not always warn/amber', () => {
    for (const s of ['requested', 'awaiting_driver', 'awaiting_payment'] as const) {
      expect(orderStateBadge(s).tone).toBe('warn');
    }
    for (const s of ['paid', 'ready', 'collected', 'delivered'] as const) {
      expect(orderStateBadge(s).tone).toBe('ok');
    }
    for (const s of ['rejected', 'cancelled', 'expired', 'disputed', 'returning', 'returned'] as const) {
      expect(orderStateBadge(s).tone).toBe('danger');
    }
    for (const s of ['accepted', 'out_for_delivery'] as const) {
      expect(orderStateBadge(s).tone).toBe('neutral');
    }
  });

  it('icon follows state: clock only while waiting, truck only on the road', () => {
    expect(orderStateBadge('delivered').icon).toBe('check-circle-outline');
    expect(orderStateBadge('rejected').icon).toBe('close-circle-outline');
    expect(orderStateBadge('out_for_delivery').icon).toBe('truck-delivery-outline');
    expect(orderStateBadge('ready').icon).toBe('storefront-outline');
    expect(orderStateBadge('requested').icon).toBe('clock-outline');
  });

  it('cancel needs two taps: first tap only asks, never cancels (#424)', () => {
    // First tap on Cancel order: confirm step opens, order untouched.
    expect(nextCancelStep('idle', 'tap-cancel')).toEqual({ step: 'confirming', cancel: false });
    // Tapping Cancel again while confirming still does not cancel.
    expect(nextCancelStep('confirming', 'tap-cancel')).toEqual({ step: 'confirming', cancel: false });
    // Keep my order: back to idle, order untouched.
    expect(nextCancelStep('confirming', 'keep')).toEqual({ step: 'idle', cancel: false });
    // Only the explicit Yes inside the confirm step cancels.
    expect(nextCancelStep('confirming', 'confirm')).toEqual({ step: 'idle', cancel: true });
    // A stale confirm/keep without the confirm step open cannot cancel.
    expect(nextCancelStep('idle', 'confirm')).toEqual({ step: 'idle', cancel: false });
    expect(nextCancelStep('idle', 'keep')).toEqual({ step: 'idle', cancel: false });
  });
});

describe('farmer rating selection (#408)', () => {
  it('preselects the rating already given, not 5', () => {
    expect(ratingSelection(2, null)).toEqual({ selected: 2, unchanged: true });
    expect(ratingSelection(3, null)).toEqual({ selected: 3, unchanged: true });
  });

  it('unrated orders keep the 5-star default and can submit', () => {
    expect(ratingSelection(undefined, null)).toEqual({ selected: 5, unchanged: false });
    expect(ratingSelection(undefined, 4)).toEqual({ selected: 4, unchanged: false });
  });

  it('picking a different value re-enables submit; re-picking the same does not', () => {
    expect(ratingSelection(2, 4)).toEqual({ selected: 4, unchanged: false });
    expect(ratingSelection(2, 2)).toEqual({ selected: 2, unchanged: true });
  });
});

describe('stuck payments (#710)', () => {
  it('takes back "I have paid" only until the shop confirms the money', () => {
    expect(canCancelNotPaid(o('awaiting_payment', true))).toBe(true);
    expect(canCancelNotPaid(o('awaiting_payment'))).toBe(false);
    expect(canCancelNotPaid(o('paid', true))).toBe(false);
  });
  it('can report while money is in question, also after the order ended', () => {
    expect(canDispute({ ...o('awaiting_payment'), paymentRefused: true })).toBe(true);
    expect(canDispute({ ...o('expired'), paymentDeadline: '2026-12-20T10:00:00Z' })).toBe(true);
    expect(canDispute(o('expired'))).toBe(false);
    expect(canDispute(o('cancelled'))).toBe(false);
    expect(canDispute({ ...o('cancelled'), refundStatus: 'not_received' })).toBe(true);
    expect(canDispute({ ...o('cancelled'), refundStatus: 'received' })).toBe(false);
  });
  it('keeps checking an ended order while its money can still move', () => {
    expect(stopPolling({ state: 'cancelled' })).toBe(true);
    expect(stopPolling({ state: 'cancelled', refundStatus: 'received' })).toBe(true);
    expect(stopPolling({ state: 'cancelled', refundStatus: 'due' })).toBe(false);
    expect(stopPolling({ state: 'returned', refundStatus: 'given' })).toBe(false);
    expect(stopPolling({ state: 'disputed' })).toBe(false);
    expect(stopPolling({ state: 'paid' })).toBe(false);
  });
});
