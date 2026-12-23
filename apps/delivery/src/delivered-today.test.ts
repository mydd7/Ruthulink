import { deliveredToday } from './lib';

// #647: Home's fallback "trips/earned today" must follow the delivery day,
// not the day the farmer placed the order.
describe('deliveredToday (#647)', () => {
  const now = new Date(2026, 11, 23, 10, 0); // local 23 Dec 2026, 10:00

  it('counts a trip ordered yesterday and delivered today', () => {
    expect(deliveredToday(
      { createdAt: '2026-12-22T18:00:00', deliveredAt: '2026-12-23T08:30:00' }, now,
    )).toBe(true);
  });

  it('does not count a trip ordered today but delivered tomorrow', () => {
    expect(deliveredToday(
      { createdAt: '2026-12-23T09:00:00', deliveredAt: '2026-12-24T08:30:00' }, now,
    )).toBe(false);
  });

  it('keeps the demo label behaviour when deliveredAt is absent', () => {
    expect(deliveredToday({ createdAt: 'today 7:30 AM' }, now)).toBe(true);
    expect(deliveredToday({ createdAt: 'yesterday 4:45 PM' }, now)).toBe(false);
  });

  it('falls back to createdAt when deliveredAt is unreadable', () => {
    expect(deliveredToday({ createdAt: '2026-12-23T09:00:00', deliveredAt: 'not-a-date' }, now)).toBe(true);
    expect(deliveredToday({ createdAt: '', deliveredAt: undefined }, now)).toBe(false);
  });
});
