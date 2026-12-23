import { demoOrders } from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';
import { orderCardA11yLabel } from './order-card-a11y';

// Echo keys (with params) so the test pins composition, not wording —
// wording itself is covered by EN/TE parity tests.
const t = (key: TranslationKey, params?: Record<string, string | number>) =>
  params ? `${key}:${Object.values(params).join(':')}` : key;

describe('orderCardA11yLabel (#583)', () => {
  it('announces farmer, village, total, items, next step, state, fulfilment, bags and countdown', () => {
    const order = demoOrders.find((o) => o.state === 'requested')!;
    const label = orderCardA11yLabel(order, t, 12);
    expect(label).toContain(order.farmerName);
    expect(label).toContain(order.villageName);
    expect(label).toContain('₹2,560');
    expect(label).toContain('Vermicompost 25kg × 4');
    expect(label).toContain('stepAcceptOrReject');
    expect(label).toContain('state_requested');
    expect(label).toContain('delivery');
    expect(label).toContain('bags:4');
    expect(label).toContain('minutesLeft:12');
  });

  it('says time up instead of a negative countdown, and omits next step when there is none', () => {
    const requested = demoOrders.find((o) => o.state === 'requested')!;
    expect(orderCardA11yLabel(requested, t, 0)).toContain('timeUp');
    const delivered = { ...requested, state: 'delivered' as const };
    const label = orderCardA11yLabel(delivered, t, null);
    expect(label).not.toContain('stepAcceptOrReject');
    expect(label).not.toContain('minutesLeft');
    expect(label).toContain('state_delivered');
  });

  it('falls back to the farmer string and skips empty parts', () => {
    const order = { ...demoOrders[0]!, farmerName: '', villageName: '' };
    const label = orderCardA11yLabel(order, t, null);
    expect(label.startsWith('farmer, ')).toBe(true);
    expect(label).not.toContain(', ,');
  });
});
