import { appendRejected, queuedRejectionMessage } from './queuedAction';

const t = (key: string, params?: Record<string, string | number>) =>
  (params?.reason ? `${key}:${params.reason}` : key);

describe('queued shop action refusals (#468)', () => {
  it('maps a refused queued accept to the translated reason, never raw server text', () => {
    const msg = queuedRejectionMessage(
      { action: { id: 'q1', path: '/orders/o1/accept', method: 'POST', queuedAt: 0 }, status: 409, message: 'accept window expired SECRET-DETAIL' },
      t,
    );
    expect(msg).toBe('queuedRejectedOther:errAcceptExpired');
    expect(msg).not.toContain('SECRET-DETAIL');
  });

  it('maps a refused queued stock save above MRP', () => {
    expect(queuedRejectionMessage(
      { action: { id: 'q2', path: '/shops/me/stock/p1', method: 'PUT', queuedAt: 0 }, status: 422, message: 'price above MRP' },
      t,
    )).toBe('queuedRejectedOther:errPriceAboveMrp');
  });

  it('caps the notice list at 3 and does not stack duplicates', () => {
    expect(appendRejected(['a', 'b', 'c'], 'd')).toEqual(['b', 'c', 'd']);
    expect(appendRejected(['a', 'b'], 'b')).toEqual(['a', 'b']);
  });
});
