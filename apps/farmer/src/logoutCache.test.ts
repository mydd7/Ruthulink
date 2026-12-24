import { QueryClient } from '@tanstack/react-query';
import { clearPrivateFarmerDataOnLogout, PRIVATE_FARMER_QUERY_KEYS } from './logoutCache';

describe('farmer logout private-cache clearing (#432)', () => {
  it('logged-in -> logged-out removes private orders, keeps public cache', () => {
    const qc = new QueryClient();
    qc.setQueryData(['farmer-orders'], [{ id: 'a-order' }]);
    qc.setQueryData(['order', 'a-order'], { id: 'a-order', pickupCode: '1234' });
    qc.setQueryData(['products'], [{ id: 'p1' }]);
    qc.setQueryData(['directory-shops'], [{ id: 's1' }]);
    const clearedOrders: unknown[] = [];

    const cleared = clearPrivateFarmerDataOnLogout(true, false, qc, (orders) => {
      clearedOrders.push(orders);
    });

    expect(cleared).toBe(true);
    expect(qc.getQueryData(['farmer-orders'])).toBeUndefined();
    expect(qc.getQueryData(['order', 'a-order'])).toBeUndefined();
    // Public catalogue/directory survive for offline guest browsing.
    expect(qc.getQueryData(['products'])).toEqual([{ id: 'p1' }]);
    expect(qc.getQueryData(['directory-shops'])).toEqual([{ id: 's1' }]);
    expect(clearedOrders).toEqual([[]]);
  });

  it('session restore / staying logged in or out clears nothing', () => {
    const qc = new QueryClient();
    qc.setQueryData(['farmer-orders'], [{ id: 'a-order' }]);
    const clearOrders = jest.fn();

    expect(clearPrivateFarmerDataOnLogout(false, true, qc, clearOrders)).toBe(false);
    expect(clearPrivateFarmerDataOnLogout(true, true, qc, clearOrders)).toBe(false);
    expect(clearPrivateFarmerDataOnLogout(false, false, qc, clearOrders)).toBe(false);
    expect(qc.getQueryData(['farmer-orders'])).toEqual([{ id: 'a-order' }]);
    expect(clearOrders).not.toHaveBeenCalled();
  });

  it('private keys are exactly the orders list, order detail and alerts', () => {
    expect(PRIVATE_FARMER_QUERY_KEYS).toEqual([['farmer-orders'], ['order'], ['farmer-alerts']]);
  });
});
