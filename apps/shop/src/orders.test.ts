import type { Order } from '@rythulink/api';
import {
  daysUntil, filterOrders, formatDateInput, minutesLeft, needsShopAction, nextStepKey,
  openingHoursText, parseOpeningHours, sortByUrgency, syncErrorKey,
} from './orders';

const order = (id: string, state: Order['state'], extra: Partial<Order> = {}): Order => ({
  id, farmerName: 'F', farmerPhone: '', shopId: 's1', shopName: 'S', villageId: 'v', villageName: 'V',
  fulfilment: 'pickup', state, items: [], itemTotalPaise: 0, deliveryFeePaise: 0,
  pickupCode: '', deliveryOtp: '', createdAt: '2026-12-18T10:00:00Z', ...extra,
});

describe('shop order helpers', () => {
  it('only asks the shop to confirm payment once the farmer declared it', () => {
    expect(needsShopAction(order('a', 'awaiting_payment'))).toBe(false);
    expect(needsShopAction(order('a', 'awaiting_payment', { paymentDeclared: true }))).toBe(true);
    expect(nextStepKey(order('a', 'awaiting_payment'))).toBe('stepWaitPayment');
    expect(nextStepKey(order('a', 'awaiting_payment', { paymentDeclared: true }))).toBe('stepCheckPayment');
  });

  it('names the right handover step per fulfilment', () => {
    expect(nextStepKey(order('a', 'ready', { fulfilment: 'delivery' }))).toBe('stepHandoverDriver');
    expect(nextStepKey(order('a', 'ready'))).toBe('stepHandoverFarmer');
    expect(nextStepKey(order('a', 'collected'))).toBeNull();
  });

  it('sorts new requests first and keeps server order within a group', () => {
    const list = [
      order('done', 'collected'), order('pack', 'paid'), order('new1', 'requested'),
      order('wait', 'awaiting_driver'), order('new2', 'requested'),
    ];
    expect(sortByUrgency(list).map((o) => o.id)).toEqual(['new1', 'new2', 'pack', 'done', 'wait']);
  });

  it('filters by tab', () => {
    const list = [order('a', 'requested'), order('b', 'paid'), order('c', 'ready')];
    expect(filterOrders(list, 'pack').map((o) => o.id)).toEqual(['b']);
    expect(filterOrders(list, 'all')).toHaveLength(3);
  });

  it('counts minutes and days to deadlines', () => {
    const now = Date.parse('2026-12-18T10:00:00Z');
    expect(minutesLeft('2026-12-18T10:04:30Z', now)).toBe(5);
    expect(minutesLeft('2026-12-18T09:00:00Z', now)).toBe(0);
    expect(minutesLeft(undefined, now)).toBeNull();
    expect(daysUntil('not a date')).toBeNull();
    expect(daysUntil('2026-12-20', new Date('2026-12-18T12:00:00'))).toBe(2);
  });

  it('maps server rejections to clear messages', () => {
    expect(syncErrorKey(409, 'Insufficient stock to reserve')).toBe('errStockShort');
    expect(syncErrorKey(409, 'Farmer has not declared payment yet')).toBe('errNotPaidYet');
    expect(syncErrorKey(422, 'Wrong code')).toBe('wrongOtp');
    expect(syncErrorKey(429, 'Too many wrong code attempts')).toBe('errTooManyCodes');
    expect(syncErrorKey(422, 'Price above MRP')).toBe('errPriceAboveMrp');
    expect(syncErrorKey(409, 'Order state changed; please refresh')).toBe('errOrderChanged');
    expect(syncErrorKey(500, 'boom')).toBe('errorGeneric');
  });

  it('round-trips opening hours text', () => {
    expect(parseOpeningHours(openingHoursText(7, 21))).toEqual([7, 21]);
    expect(parseOpeningHours(openingHoursText(6, 24))).toEqual([6, 24]);
    expect(parseOpeningHours('8:00 AM – 8:00 PM')).toEqual([8, 20]);
    expect(parseOpeningHours('')).toEqual([8, 20]);
  });

  it('formats a typed expiry date', () => {
    expect(formatDateInput('20271231')).toBe('2027-12-31');
    expect(formatDateInput('2027-1')).toBe('2027-1');
  });
});
