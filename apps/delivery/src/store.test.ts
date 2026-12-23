import { DEMO_MODE } from '@rythulink/api';
import { isLogoutTransition, useDelivery } from './store';

// #549: manual logout / delete-account left the previous driver's trips,
// progress, name, capacity and online state in the store (and the query
// cache) for the next driver on a shared phone. reset() must return the
// store to its launch state, and the layout watcher must fire exactly on
// logged-in -> logged-out.
describe('delivery store reset on logout (#549)', () => {
  it('clears private driver state back to launch values', () => {
    const s = useDelivery.getState();
    s.setOnline(true);
    s.setDriverName('Previous Driver');
    s.setCapacityKg(750);
    s.setOrders([{ id: 'private-trip' } as never]);
    s.setProgress('private-trip', { stage: 'handover', feeReceived: true, feeMethod: 'cash' });

    useDelivery.getState().reset();

    const after = useDelivery.getState();
    expect(after.progress).toEqual({});
    if (!DEMO_MODE) {
      expect(after.orders).toEqual([]);
      expect(after.driverName).toBe('');
      expect(after.capacityKg).toBe(0);
      expect(after.isOnline).toBe(false);
    } else {
      // Demo re-seeds exactly as at launch; no private trip survives.
      expect(after.orders.some((o) => o.id === 'private-trip')).toBe(false);
      expect(after.driverName).not.toBe('Previous Driver');
    }
  });

  it('watcher fires only on logged-in -> logged-out', () => {
    expect(isLogoutTransition(true, false)).toBe(true);
    expect(isLogoutTransition(false, false)).toBe(false);
    expect(isLogoutTransition(false, true)).toBe(false);
    expect(isLogoutTransition(true, true)).toBe(false);
  });
});
