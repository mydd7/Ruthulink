import { TWO_WHEELER, TWO_WHEELER_MAX_KG, VEHICLE_TYPES } from './lib';

// These strings are the backend wire format (`vehicle_type`); the server
// keys its two-wheeler capacity cap on 'Two-wheeler' exactly. Pin them so
// a rename here cannot silently break registration or the cap (#165).
describe('vehicle types', () => {
  it('keeps the exact wire values sent to the backend', () => {
    expect([...VEHICLE_TYPES]).toEqual([
      'Tractor trolley', 'Mini truck', 'Auto rickshaw', 'Pickup van', 'Two-wheeler',
    ]);
  });

  it('two-wheeler constant is one of the offered types, capped at 40 kg', () => {
    expect(VEHICLE_TYPES).toContain(TWO_WHEELER);
    expect(TWO_WHEELER).toBe('Two-wheeler');
    expect(TWO_WHEELER_MAX_KG).toBe(40);
  });
});
