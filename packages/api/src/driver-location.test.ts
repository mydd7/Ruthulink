import { normaliseOrder } from './client';

const row = { id: 'o1', state: 'out_for_delivery', items: [] };

describe('driverLocation on orders (#39)', () => {
  it('maps the server point', () => {
    const o = normaliseOrder({ ...row, driver_location: { lat: 17.14, lng: 79.62, at: '2026-12-19T16:00:00+00:00' } });
    expect(o?.driverLocation).toEqual({ lat: 17.14, lng: 79.62, at: '2026-12-19T16:00:00+00:00' });
  });

  it('drops missing, broken or null-island points', () => {
    expect(normaliseOrder({ ...row, driver_location: null })?.driverLocation).toBeUndefined();
    expect(normaliseOrder({ ...row, driver_location: { lat: 'x', lng: 1 } })?.driverLocation).toBeUndefined();
    expect(normaliseOrder({ ...row, driver_location: { lat: 0, lng: 0 } })?.driverLocation).toBeUndefined();
    expect(normaliseOrder({ ...row, driver_location: { lat: 95, lng: 1 } })?.driverLocation).toBeUndefined();
  });
});
