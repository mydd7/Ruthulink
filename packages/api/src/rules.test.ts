import { canTransition, deliveryFeePaise, fulfilmentAllowed, priceWithinMrp, shopVisible, vehicleFits } from './rules';
import { demoProducts, demoShops, demoStock, demoVillages, demoDrivers, demoFarmers } from './demo';
import { queueAction, queuedCount } from './client';

describe('rules', () => {
  it('driver accepts before payment: no path requested->paid', () => {
    expect(canTransition('requested', 'paid')).toBe(false);
    expect(canTransition('awaiting_driver', 'awaiting_payment')).toBe(true);
    expect(canTransition('awaiting_payment', 'paid')).toBe(true);
  });
  it('urea availability only, subsidised pickup only', () => {
    const urea = demoProducts.find((p) => p.availabilityOnly)!;
    const dap = demoProducts.find((p) => p.subsidised && !p.availabilityOnly)!;
    const neem = demoProducts.find((p) => !p.subsidised)!;
    expect(fulfilmentAllowed(urea, 'pickup').ok).toBe(false);
    expect(fulfilmentAllowed(dap, 'delivery').ok).toBe(false);
    expect(fulfilmentAllowed(dap, 'pickup').ok).toBe(true);
    expect(fulfilmentAllowed(neem, 'delivery').ok).toBe(true);
  });
  it('MRP, expiry, capacity, fee', () => {
    const p = demoProducts[1]!;
    expect(priceWithinMrp(p.mrpPaise!, p)).toBe(true);
    expect(priceWithinMrp(p.mrpPaise! + 100, p)).toBe(false);
    expect(shopVisible('2024-01-01', true)).toBe(false);
    expect(shopVisible('2027-01-01', true)).toBe(true);
    expect(vehicleFits(300, 250)).toBe(true);
    expect(vehicleFits(300, 350)).toBe(false);
    expect(deliveryFeePaise(0)).toBe(10000);
    expect(deliveryFeePaise(5)).toBe(20000);
  });
  it('demo seed counts 12/6/5/3/10', () => {
    expect(demoProducts).toHaveLength(12);
    expect(demoShops).toHaveLength(6);
    expect(demoVillages).toHaveLength(5);
    expect(demoDrivers).toHaveLength(3);
    expect(demoFarmers).toHaveLength(10);
    expect(demoStock.length).toBe(72);
  });
  it('offline queue stores actions', () => {
    const before = queuedCount();
    queueAction({ path: '/orders', method: 'POST', body: {} });
    expect(queuedCount()).toBe(before + 1);
  });
});
