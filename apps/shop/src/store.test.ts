import type { OrderState } from '@rythulink/api';
import { ACTIVE_STATES, PAST_STATES } from './store';

// Every state the backend can put an order in (packages/api OrderState).
const ALL_STATES: OrderState[] = [
  'requested', 'accepted', 'awaiting_driver', 'awaiting_payment', 'paid',
  'ready', 'collected', 'out_for_delivery', 'delivered',
  'rejected', 'cancelled', 'expired', 'disputed', 'returning', 'returned',
];

describe('shop order state lists', () => {
  it('keeps a returning order active so the shop can confirm the bags back', () => {
    expect(ACTIVE_STATES).toContain('returning');
  });

  it('keeps a returned order in history after confirmation', () => {
    expect(PAST_STATES).toContain('returned');
  });

  it('puts every order state in exactly one list, so none vanish from the app', () => {
    for (const state of ALL_STATES) {
      const inActive = (ACTIVE_STATES as readonly string[]).includes(state);
      const inPast = (PAST_STATES as readonly string[]).includes(state);
      expect(inActive !== inPast).toBe(true);
    }
    expect(ACTIVE_STATES.length + PAST_STATES.length).toBe(ALL_STATES.length);
  });
});
