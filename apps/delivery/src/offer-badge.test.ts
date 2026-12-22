import { readFileSync } from 'fs';
import { join } from 'path';
import type { Order } from '@rythulink/api';
import { offerBadgeCount } from './offer-badge';

const order = (
  state: Order['state'],
  fulfilment: Order['fulfilment'] = 'delivery',
): Pick<Order, 'fulfilment' | 'state'> => ({ state, fulfilment });

describe('delivery Trips tab offer badge (#567)', () => {
  const offers = [order('awaiting_driver'), order('requested')];

  it('counts delivery offers while online, like the Home/Trips lists', () => {
    expect(offerBadgeCount(offers, true)).toBe(2);
  });

  it('shows no badge while offline, even with offers still in the store', () => {
    // Regression: toggling offline left stored offers counted on the tab
    // badge, sending the driver to the offline dead-end Trips screen.
    expect(offerBadgeCount(offers, false)).toBe(0);
  });

  it('excludes non-offer states and pickup orders while online', () => {
    const mixed = [
      ...offers,
      order('awaiting_payment'), order('paid'), order('out_for_delivery'),
      order('delivered'), order('cancelled'),
      order('awaiting_driver', 'pickup'), order('requested', 'pickup'),
    ];
    expect(offerBadgeCount(mixed, true)).toBe(2);
    expect(offerBadgeCount([], true)).toBe(0);
    expect(offerBadgeCount([], false)).toBe(0);
  });

  it('layout badge is wired through offerBadgeCount with the online state', () => {
    const layout = readFileSync(join(__dirname, '..', 'app', '_layout.tsx'), 'utf8');
    expect(layout).toContain('offerBadgeCount(s.orders, s.isOnline)');
    expect(layout).not.toContain(
      "s.orders.filter((o) => o.state === 'awaiting_driver'",
    );
  });
});
