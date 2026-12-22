import { hasOlderOrders, mergeOrderPages } from './orderHistory';

const o = (id: string) => ({ id }) as never;

describe('order history paging (#367)', () => {
  it('appends the next page deduped by id, keeping newest-first order', () => {
    const merged = mergeOrderPages([o('3'), o('2')], [o('2'), o('1')]);
    expect(merged.map((x: { id: string }) => x.id)).toEqual(['3', '2', '1']);
  });

  it('only offers older orders after a full page', () => {
    expect(hasOlderOrders(100, 100)).toBe(true);
    expect(hasOlderOrders(99, 100)).toBe(false);
    expect(hasOlderOrders(0, 100)).toBe(false);
  });
});
