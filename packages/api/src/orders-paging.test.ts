import { ORDERS_PAGE_SIZE, fetchOrders, ordersPagePath } from './client';

describe('orders paging (#367)', () => {
  it('builds limit+offset paths and guards bad offsets', () => {
    expect(ORDERS_PAGE_SIZE).toBe(100);
    expect(ordersPagePath()).toBe('/orders?limit=100&offset=0');
    expect(ordersPagePath(100)).toBe('/orders?limit=100&offset=100');
    expect(ordersPagePath(-5)).toBe('/orders?limit=100&offset=0');
    expect(ordersPagePath(10.9)).toBe('/orders?limit=100&offset=10');
    expect(ordersPagePath(Number.NaN)).toBe('/orders?limit=100&offset=0');
  });

  it('fetchOrders(offset) requests that page', async () => {
    const realFetch = globalThis.fetch;
    const urls: string[] = [];
    globalThis.fetch = (async (url: string) => {
      urls.push(String(url));
      return { ok: true, status: 200, text: async () => '[]' };
    }) as never;
    try {
      await fetchOrders(200);
    } finally {
      globalThis.fetch = realFetch;
    }
    expect(urls[0]).toContain('/orders?limit=100&offset=200');
  });
});
