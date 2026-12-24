import { flushQueue, queuedCount, hydrateQueue } from '@rythulink/api';
import { attemptFor, orderFingerprint, placeOrder, savedAttempt, type OrderBody } from './placeOrder';
import { useFarmer } from './store';

const body: OrderBody = {
  shop_id: 's1', fulfilment: 'pickup', items: [{ product_id: 'p7', qty: 2 }, { product_id: 'p8', qty: 1 }],
};

/** A server that saves orders like the real one: same key, same order. */
function fakeServer() {
  const orders: { id: string; key?: string }[] = [];
  const save = (init?: RequestInit) => {
    const sent = JSON.parse(String(init?.body)) as OrderBody & { client_key?: string };
    let row = orders.find((o) => o.key !== undefined && o.key === sent.client_key);
    if (!row) { row = { id: `srv-${orders.length + 1}`, key: sent.client_key }; orders.push(row); }
    return JSON.stringify({
      id: row.id, shop_id: sent.shop_id, fulfilment: sent.fulfilment, state: 'requested', items: [], created_at: 'x',
    });
  };
  return { orders, save };
}

describe('one tap, one order (#709)', () => {
  const realFetch = globalThis.fetch;
  beforeEach(() => hydrateQueue([]));
  afterEach(() => { globalThis.fetch = realFetch; });

  it('makes one order when the server saved it but the reply was lost', async () => {
    const server = fakeServer();
    let lost = true;
    globalThis.fetch = jest.fn(async (_url: unknown, init?: RequestInit) => {
      const text = server.save(init);
      if (lost) { lost = false; throw new TypeError('Network request failed'); }
      return new Response(text, { status: 200 });
    }) as unknown as typeof fetch;
    await expect(placeOrder(body, attemptFor(null, body))).resolves.toBeNull(); // waits in the queue
    expect(queuedCount()).toBe(1);
    await flushQueue();
    expect(queuedCount()).toBe(0);
    expect(server.orders).toHaveLength(1);
  });

  it('a reply cut off halfway waits in the queue instead of showing a made-up order', async () => {
    const server = fakeServer();
    let cut = true;
    globalThis.fetch = jest.fn(async (_url: unknown, init?: RequestInit) => {
      const text = server.save(init);
      const part = cut ? text.slice(0, 20) : text; cut = false;
      return new Response(part, { status: 201 });
    }) as unknown as typeof fetch;
    await expect(placeOrder(body, attemptFor(null, body))).resolves.toBeNull();
    await flushQueue();
    expect(server.orders).toHaveLength(1);
  });

  it('a second tap after a gateway error is still the same order', async () => {
    const server = fakeServer();
    let first = true;
    globalThis.fetch = jest.fn(async (_url: unknown, init?: RequestInit) => {
      const text = server.save(init);
      if (first) { first = false; return new Response('<html>', { status: 502 }); }
      return new Response(text, { status: 200 });
    }) as unknown as typeof fetch;
    const attempt = attemptFor(null, body);
    await expect(placeOrder(body, attempt)).rejects.toMatchObject({ status: 502 });
    const order = await placeOrder(body, attemptFor(attempt, { ...body }));
    expect(order?.id).toBe('srv-1');
    expect(server.orders).toHaveLength(1);
  });

  it('keeps the key for the same order and changes it for another', () => {
    const a = attemptFor(null, body);
    expect(a.key).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(attemptFor(a, { ...body, items: [...body.items].reverse() })).toBe(a);
    // The pin is lost when the app closes, so it must not change the key.
    expect(attemptFor(a, { ...body, drop_lat: 17.1, drop_lng: 79.6 })).toBe(a);
    expect(attemptFor(a, { ...body, items: [{ product_id: 'p7', qty: 3 }] }).key).not.toBe(a.key);
    expect(attemptFor(a, { ...body, fulfilment: 'delivery' }).key).not.toBe(a.key);
    expect(attemptFor(null, body).key).not.toBe(a.key);
  });

  it('forgets the key with the cart, so the next order is a new one', () => {
    useFarmer.getState().setOrderAttempt(attemptFor(null, body));
    useFarmer.getState().clearCart();
    expect(useFarmer.getState().orderAttempt).toBeNull();
  });

  it('reads back only a usable saved key', () => {
    const a = attemptFor(null, body);
    expect(savedAttempt(JSON.parse(JSON.stringify(a)))).toEqual({ key: a.key, fingerprint: orderFingerprint(body) });
    for (const bad of [null, undefined, 'x', {}, { key: 'a b', fingerprint: '' }, { key: a.key }]) {
      expect(savedAttempt(bad)).toBeNull();
    }
  });
});
