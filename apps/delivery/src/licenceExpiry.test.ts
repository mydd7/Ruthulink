import { isFutureDate } from './lib';

const NOW = new Date('2026-12-22T00:00:00');

describe('licence expiry date (#466)', () => {
  it('rejects impossible calendar dates JS would roll forward', () => {
    expect(isFutureDate('2027-02-31', NOW)).toBe(false);
    expect(isFutureDate('2027-04-31', NOW)).toBe(false);
    expect(isFutureDate('2027-02-29', NOW)).toBe(false); // 2027 is not a leap year
    expect(isFutureDate('2027-13-01', NOW)).toBe(false);
    expect(isFutureDate('2027-00-10', NOW)).toBe(false);
    expect(isFutureDate('2027-01-00', NOW)).toBe(false);
  });
  it('accepts real future dates, including leap day', () => {
    expect(isFutureDate('2028-02-29', NOW)).toBe(true);
    expect(isFutureDate('2030-03-31', NOW)).toBe(true);
    expect(isFutureDate('2026-12-22', NOW)).toBe(true); // valid through end of day
  });
  it('rejects past and malformed dates', () => {
    expect(isFutureDate('2026-12-21', NOW)).toBe(false);
    expect(isFutureDate('31-03-2030', NOW)).toBe(false);
    expect(isFutureDate('', NOW)).toBe(false);
  });
});
