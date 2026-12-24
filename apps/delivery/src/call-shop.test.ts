import { readFileSync } from 'fs';
import { join } from 'path';
import { canCallShop } from './call-shop';

// #742 (split from virtual-user #729): the active-trip screen had Navigate
// and Call farmer but no Call shop, even though shopPhone is serialised on
// the order and the EN/TE callShop strings already exist. A driver at a
// closed shop / waiting on bags / returning bags had no one-tap shop call.
describe('canCallShop (#742)', () => {
  it('shows Call shop from accept through returning when a number is known', () => {
    for (const stage of ['toShop', 'bags', 'handover', 'returning'] as const) {
      expect(canCallShop('9000000000', stage)).toBe(true);
    }
  });

  it('hides Call shop on the offer stage and once the trip is over', () => {
    expect(canCallShop('9000000000', 'offer')).toBe(false);
    expect(canCallShop('9000000000', 'done')).toBe(false);
    expect(canCallShop('9000000000', 'closed')).toBe(false);
  });

  it('hides Call shop when no shop phone is known', () => {
    expect(canCallShop(undefined, 'toShop')).toBe(false);
    expect(canCallShop('', 'bags')).toBe(false);
    expect(canCallShop('   ', 'returning')).toBe(false);
  });
});

describe('delivery Call shop wiring (#742)', () => {
  const trip = readFileSync(join(__dirname, '..', 'app', 'trip', '[id].tsx'), 'utf8');

  it('renders the existing EN/TE callShop label with the shop number', () => {
    expect(trip).toContain("canCallShop(order.shopPhone, stage)");
    expect(trip).toContain("label={`${t('callShop')}: ${order.shopPhone}`}");
  });

  it('opens tel: through the shared open() so a failed dialler tap surfaces an error', () => {
    expect(trip).toContain('onPress={() => open(`tel:${order.shopPhone}`)}');
  });
});
