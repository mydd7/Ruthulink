import { appendRejectionNotice, queuedRejectionMessage } from './queuedOrder';

// #456: a queued offline order refused on replay must tell the farmer to
// order again (cart was already cleared) — never vanish silently.
const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key}:${Object.values(params).join(',')}` : key;

describe('queuedRejectionMessage (#456)', () => {
  it('tells the farmer a refused queued order must be placed again', () => {
    const msg = queuedRejectionMessage(
      { action: { id: '1', path: '/orders', method: 'POST', queuedAt: 0 }, status: 409, message: 'Shop is closed' },
      t as never,
    );
    expect(msg).toBe('queuedOrderRejected');
  });

  it('does not leak the raw server detail for other queued actions', () => {
    const msg = queuedRejectionMessage(
      { action: { id: '2', path: '/orders/abc/cancel', method: 'POST', queuedAt: 0 }, status: 409, message: 'internal detail' },
      t as never,
    );
    expect(msg).toBe('queuedRejectedOther:errorGeneric');
    expect(msg).not.toContain('internal detail');
  });
});

describe('appendRejectionNotice (#456)', () => {
  it('caps the notice list at 3, newest kept', () => {
    expect(appendRejectionNotice(['a', 'b', 'c'], 'd')).toEqual(['b', 'c', 'd']);
  });
  it('does not stack the same notice twice in a row', () => {
    expect(appendRejectionNotice(['a'], 'a')).toEqual(['a']);
  });
});
