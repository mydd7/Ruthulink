import type { Order } from '@rythulink/api';
import { hasOlderOrders, mergeOrderPages } from './history-paging';

const order = (id: string, state: Order['state'] = 'collected'): Order => ({
  id, farmerName: 'F', farmerPhone: '', shopId: 's1', shopName: 'S', villageId: 'v', villageName: 'V',
  fulfilment: 'pickup', state, items: [], itemTotalPaise: 0, deliveryFeePaise: 0,
  pickupCode: '', deliveryOtp: '', createdAt: '2026-12-18T10:00:00Z',
});

describe('shop history paging (#376)', () => {
  it('appends an older page deduped by id (offset shift overlap)', () => {
    const first = [order('a'), order('b', 'paid')];
    const olderPage = [order('b', 'paid'), order('c'), order('d', 'cancelled')];
    expect(mergeOrderPages(first, olderPage).map((o) => o.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('polling refetch of first page neither loses nor duplicates loaded older orders', () => {
    const older = [order('c'), order('d')];
    // Refetch returns a shifted first page that now also contains c.
    const refetched = [order('new'), order('a'), order('c')];
    expect(mergeOrderPages(refetched, older).map((o) => o.id)).toEqual(['new', 'a', 'c', 'd']);
  });

  it('full page may have older orders; short page is the end', () => {
    expect(hasOlderOrders(100, 100)).toBe(true);
    expect(hasOlderOrders(99, 100)).toBe(false);
    expect(hasOlderOrders(0, 100)).toBe(false);
  });
});
