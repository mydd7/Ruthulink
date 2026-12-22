import { showStaleTripsNotice } from './trips-load-state';

describe('showStaleTripsNotice (#530)', () => {
  it('warns when a refresh failed but earlier orders are on screen', () => {
    expect(showStaleTripsNotice({ demo: false, isError: true, orderCount: 3 })).toBe(true);
  });

  it('warns even when the cached orders include no offers/active trips (stale "No trips")', () => {
    // orderCount counts every cached order; a delivered-only history still
    // makes the offers empty state / zero counts a stale claim.
    expect(showStaleTripsNotice({ demo: false, isError: true, orderCount: 1 })).toBe(true);
  });

  it('does not warn when nothing was ever loaded (full ErrorState covers it)', () => {
    expect(showStaleTripsNotice({ demo: false, isError: true, orderCount: 0 })).toBe(false);
  });

  it('does not warn after a successful refresh', () => {
    expect(showStaleTripsNotice({ demo: false, isError: false, orderCount: 3 })).toBe(false);
  });

  it('never warns in demo mode', () => {
    expect(showStaleTripsNotice({ demo: true, isError: true, orderCount: 3 })).toBe(false);
  });
});
