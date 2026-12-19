import type { Order } from './types';
import { driverMapsUrl, driverTracking } from './tracking';

const now = Date.UTC(2026, 11, 19, 12, 0);
const base = {
  id: 'o1', farmerName: '', farmerPhone: '', shopId: 's1', shopName: '', villageId: 'v', villageName: '',
  fulfilment: 'delivery', state: 'out_for_delivery', items: [], itemTotalPaise: 0, deliveryFeePaise: 0,
  pickupCode: '', deliveryOtp: '', createdAt: '',
  shopLat: 17.14, shopLng: 79.62, dropLat: 17.23, dropLng: 79.62,
} as Order;
const at = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();

describe('driverTracking (#39)', () => {
  it('estimates distance and time to the farmer once the bags are on board', () => {
    const t = driverTracking({ ...base, driverLocation: { lat: 17.14, lng: 79.62, at: at(1) } }, now)!;
    expect(t.heading).toBe('farmer');
    expect(t.km).toBeCloseTo(10, 0);
    expect(t.etaMin).toBe(24); // ~10 km at 25 km/h
    expect(t.stale).toBe(false);
    expect(t.ageMin).toBe(1);
  });

  it('measures to the shop before pickup', () => {
    const t = driverTracking({ ...base, state: 'paid', driverLocation: { lat: 17.14, lng: 79.62, at: at(0) } }, now)!;
    expect(t.heading).toBe('shop');
    expect(t.km).toBeCloseTo(0, 3);
    expect(t.etaMin).toBe(1);
  });

  it('gives no estimate for an old point, or when the destination is unknown', () => {
    const old = driverTracking({ ...base, driverLocation: { lat: 17.14, lng: 79.62, at: at(12) } }, now)!;
    expect(old.stale).toBe(true);
    expect(old.etaMin).toBeNull();
    expect(old.ageMin).toBe(12);
    const noDrop = driverTracking({ ...base, dropLat: undefined, dropLng: undefined,
      driverLocation: { lat: 17.14, lng: 79.62, at: at(0) } }, now)!;
    expect(noDrop.km).toBeNull();
    expect(noDrop.etaMin).toBeNull();
  });

  it('measures to the shop while the bags are being returned', () => {
    const t = driverTracking({ ...base, state: 'returning', driverLocation: { lat: 17.23, lng: 79.62, at: at(0) } }, now)!;
    expect(t.heading).toBe('shop');
    expect(t.km).toBeCloseTo(10, 0);
  });

  it('shows nothing without a point or outside an active trip', () => {
    expect(driverTracking(base, now)).toBeNull();
    expect(driverTracking({ ...base, state: 'delivered', driverLocation: { lat: 1, lng: 1, at: at(0) } }, now)).toBeNull();
  });

  it('links to the driver point on Google Maps', () => {
    expect(driverMapsUrl({ lat: 17.14, lng: 79.62 })).toBe('https://www.google.com/maps/search/?api=1&query=17.14,79.62');
  });
});
