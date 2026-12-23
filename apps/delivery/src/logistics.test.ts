import type { Order } from '@rythulink/api';
import {
  driverWaitingState, earningsDayLabel, errorKey, farmerMapsUrl, mapsUrl, minutesUntil, otherProblems, queuedRejectionMessage,
  homeStatsKnown, knownOrderWeightKg, localTodayStats, noOffersKnown, offerBatches, orderActiveStops, reportLabelKey, returnWaitLeftMin, shopMapsUrl, showEmergency, tripDistanceKm, visibleOfferCount,
} from './lib';
import { progressFor, serverStage } from './store';

const base: Order = {
  id: 'o1', farmerName: 'F', farmerPhone: '', shopId: 's1', shopName: 'Sri Sai',
  villageId: 'v2', villageName: 'Kothapalli', fulfilment: 'delivery', state: 'awaiting_driver',
  items: [{ productId: 'p', productName: 'DAP 50kg', qty: 2, pricePaise: 100, weightKg: 50 }],
  itemTotalPaise: 200, deliveryFeePaise: 15000, pickupCode: '', deliveryOtp: '', createdAt: '',
};

describe('navigation', () => {
  it('goes to the shop pin before pickup and the drop pin after', () => {
    const o = { ...base, state: 'paid' as const, shopLat: 17.1, shopLng: 78.4, dropLat: 17.14, dropLng: 78.44 };
    expect(mapsUrl(o)).toBe(shopMapsUrl(o));
    expect(shopMapsUrl(o)).toContain('destination=17.1,78.4');
    expect(mapsUrl({ ...o, state: 'out_for_delivery' })).toContain('destination=17.14,78.44');
  });

  it('falls back to a village search when the order has no drop pin', () => {
    expect(farmerMapsUrl({ ...base, address: 'Near temple' })).toContain(encodeURIComponent('Near temple, Kothapalli'));
  });

  it('uses the server distance for live offers', () => {
    expect(tripDistanceKm({ ...base, distanceKm: 6.2 })).toBe(6.2);
    expect(tripDistanceKm(base)).toBe(0); // live mode: no demo distance
  });
});

describe('trip stage follows the server', () => {
  it('maps server states to stages', () => {
    expect(serverStage(base)).toBe('offer');
    expect(serverStage({ ...base, state: 'awaiting_payment', driverName: 'Ravi' })).toBe('toShop');
    expect(serverStage({ ...base, state: 'ready', loadedAt: 'x' })).toBe('bags');
    expect(serverStage({ ...base, state: 'out_for_delivery' })).toBe('handover');
    expect(serverStage({ ...base, state: 'returning' })).toBe('returning');
    expect(serverStage({ ...base, state: 'returned' })).toBe('done');
    expect(serverStage({ ...base, state: 'cancelled' })).toBe('closed');
  });

  it('never shows delivered locally when the server still says out for delivery', () => {
    const p = progressFor({ o1: { stage: 'done', feeReceived: false } }, { ...base, state: 'out_for_delivery' });
    expect(p.stage).toBe('handover');
  });

  it('keeps a queued accept and an at-shop step', () => {
    expect(progressFor({}, base, true).stage).toBe('toShop');
    const atShop = progressFor({ o1: { stage: 'bags', feeReceived: false } },
      { ...base, state: 'paid', driverName: 'Ravi' });
    expect(atShop.stage).toBe('bags');
  });

  it('drops a hand-back back to an offer', () => {
    const p = progressFor({ o1: { stage: 'bags', feeReceived: false } }, base);
    expect(p.stage).toBe('offer');
  });
});

describe('error messages', () => {
  it('names what went wrong', () => {
    expect(errorKey(409, 'Trip already taken')).toBe('errTripTaken');
    expect(errorKey(422, 'Vehicle capacity 300kg cannot carry 500kg')).toBe('errVehicleTooSmall');
    expect(errorKey(403, 'Driver not approved')).toBe('errNotApproved');
    expect(errorKey(422, 'Wrong code')).toBe('wrongOtp');
    expect(errorKey(429, 'Too many wrong code attempts')).toBe('errTooManyAttempts');
    expect(errorKey(409, 'Go online to accept trips')).toBe('errGoOnline');
    expect(errorKey(undefined)).toBe('errNoNetwork');
  });

  it('explains a refused offline handover', () => {
    const t = (k: string) => k;
    const msg = queuedRejectionMessage({
      action: { id: '1', path: '/orders/o1/deliver', method: 'POST', queuedAt: 0 },
      status: 422, message: 'Wrong code',
    }, t as never);
    expect(msg).toBe('queuedRejectedDeliver');
  });
});

describe('return-to-shop countdown (#61)', () => {
  const at = Date.UTC(2026, 11, 19, 10, 0);
  const reported = { reportKind: 'farmer_unavailable', reportAt: new Date(at).toISOString() };

  it('follows the server returnAfter, not a copy of the wait in the app', () => {
    const o = { ...reported, returnAfter: new Date(at + 25 * 60_000).toISOString() };
    expect(returnWaitLeftMin(o, at + 5 * 60_000)).toBe(20);
    expect(returnWaitLeftMin(o, at + 25 * 60_000)).toBe(0);
    expect(returnWaitLeftMin(o, at + 40 * 60_000)).toBe(0);
  });

  it('falls back to 10 minutes when an older server sends no returnAfter', () => {
    expect(returnWaitLeftMin(reported, at + 3 * 60_000)).toBe(7);
  });

  it('is null without a farmer-not-available report', () => {
    expect(returnWaitLeftMin({ reportKind: 'damage', reportAt: reported.reportAt }, at)).toBeNull();
    expect(returnWaitLeftMin({}, at)).toBeNull();
  });
});

describe('deadline countdowns (#43, #46)', () => {
  const now = Date.UTC(2026, 11, 19, 10, 0);
  it('rounds up to whole minutes and never goes below zero', () => {
    expect(minutesUntil(new Date(now + 59 * 60_000 + 1).toISOString(), now)).toBe(60);
    expect(minutesUntil(new Date(now + 30_000).toISOString(), now)).toBe(1);
    expect(minutesUntil(new Date(now - 5 * 60_000).toISOString(), now)).toBe(0);
  });
  it('is null without a readable deadline', () => {
    expect(minutesUntil(undefined, now)).toBeNull();
    expect(minutesUntil('soon', now)).toBeNull();
  });
});

describe('earnings chart labels (#44)', () => {
  it('names each server day by weekday and the last one as today', () => {
    expect(earningsDayLabel('2026-12-14', false)).toBe('dayMon');
    expect(earningsDayLabel('2026-12-19', false)).toBe('daySat');
    expect(earningsDayLabel('2026-12-19', true)).toBe('todayShort');
  });
});

describe('driver problem reports (#45)', () => {
  it('offers the problems that fit each stage', () => {
    expect(otherProblems('toShop')).toEqual(['breakdown', 'wrong_items', 'shop_closed', 'accident']);
    expect(otherProblems('handover')).toEqual(['breakdown', 'road_blocked', 'accident', 'fee_dispute']);
    expect(otherProblems('offer')).toEqual([]);
    expect(otherProblems('done')).toEqual([]);
  });
  it('shows the emergency button on every active stage, including the way back', () => {
    for (const stage of ['toShop', 'bags', 'handover', 'returning']) expect(showEmergency(stage)).toBe(true);
    for (const stage of ['offer', 'done', 'closed']) expect(showEmergency(stage)).toBe(false);
  });
});

describe('active stop order (#41)', () => {
  const shop = { shopLat: 17.0, shopLng: 79.0 };
  const near = { ...base, ...shop, id: 'near', state: 'out_for_delivery' as const, dropLat: 17.01, dropLng: 79.0 };
  const far = { ...base, ...shop, id: 'far', state: 'out_for_delivery' as const, dropLat: 17.2, dropLng: 79.0 };
  const mid = { ...base, ...shop, id: 'mid', state: 'out_for_delivery' as const, dropLat: 17.1, dropLng: 79.0 };
  const stages: Record<string, string> = { near: 'handover', far: 'handover', mid: 'handover', pick: 'bags', nopin: 'handover', back: 'returning' };
  const stageOf = (o: Order) => stages[o.id] ?? 'handover';

  it('puts pickups first, then drops nearest-first from the shop', () => {
    const pick = { ...base, id: 'pick', state: 'paid' as const };
    const out = orderActiveStops([far, near, pick, mid], stageOf).map((o) => o.id);
    expect(out).toEqual(['pick', 'near', 'mid', 'far']);
  });

  it('chains from the last drop, not the shop', () => {
    // From the shop, east is closest; from east, the far-east drop beats the north one.
    const east = { ...near, id: 'e', dropLat: 17.0, dropLng: 79.05 };
    const farEast = { ...near, id: 'fe', dropLat: 17.0, dropLng: 79.12 };
    const north = { ...near, id: 'n', dropLat: 17.09, dropLng: 79.0 };
    expect(orderActiveStops([north, farEast, east], () => 'handover').map((o) => o.id)).toEqual(['e', 'fe', 'n']);
  });

  it('keeps trips without a drop pin and returns at the end', () => {
    const nopin = { ...base, id: 'nopin', state: 'out_for_delivery' as const };
    const back = { ...base, id: 'back', state: 'returning' as const };
    expect(orderActiveStops([back, nopin, near], stageOf).map((o) => o.id)).toEqual(['near', 'nopin', 'back']);
  });
});

describe('offer batches (#41)', () => {
  const a = { ...base, id: 'a', remainingCapacityKg: 300 };
  const b = { ...base, id: 'b', villageName: 'Rampur', remainingCapacityKg: 300 };
  const other = { ...base, id: 'c', shopId: 's2', shopName: 'Kisan', remainingCapacityKg: 300 };

  it('groups two or more offers from the same shop only', () => {
    const batches = offerBatches([a, other, b]);
    expect(batches).toHaveLength(1);
    expect(batches[0]!.orders.map((o) => o.id)).toEqual(['a', 'b']);
    expect(batches[0]!.weightKg).toBe(200);
    expect(batches[0]!.fits).toBe(true);
  });

  it('does not fit when the total is over the free capacity', () => {
    const batches = offerBatches([{ ...a, remainingCapacityKg: 150 }, { ...b, remainingCapacityKg: 150 }]);
    expect(batches[0]!.fits).toBe(false);
    expect(batches[0]!.freeKg).toBe(150);
  });

  it('never fits when free capacity is unknown, unless a fallback is given', () => {
    const bare = [{ ...base, id: 'x' }, { ...base, id: 'y' }];
    expect(offerBatches(bare)[0]!.fits).toBe(false);
    expect(offerBatches(bare, 1000)[0]!.fits).toBe(true);
  });

  it('does not fit when the server says one order alone is too heavy', () => {
    expect(offerBatches([a, { ...b, capacityFits: false }])[0]!.fits).toBe(false);
  });

  it('unknown item weight: batch weight is null and never fits (#514)', () => {
    const unknown = { ...a, items: [{ productId: 'p', productName: 'X', qty: 2, pricePaise: 100, weightKg: 0 }] };
    const batches = offerBatches([unknown, b]);
    expect(batches[0]!.weightKg).toBeNull();
    expect(batches[0]!.fits).toBe(false);
  });
});

describe('knownOrderWeightKg (#514)', () => {
  const item = (weightKg: number, qty = 1) => ({ productId: 'p', productName: 'X', qty, pricePaise: 100, weightKg });
  it('sums when every item weight is known', () => {
    expect(knownOrderWeightKg({ items: [item(50, 2), item(25)] })).toBe(125);
  });
  it('null when weight unknown (0), mixed, non-finite, negative, or empty', () => {
    expect(knownOrderWeightKg({ items: [item(0, 2)] })).toBeNull();
    expect(knownOrderWeightKg({ items: [item(50), item(0)] })).toBeNull();
    expect(knownOrderWeightKg({ items: [item(Number.NaN)] })).toBeNull();
    expect(knownOrderWeightKg({ items: [item(-5)] })).toBeNull();
    expect(knownOrderWeightKg({ items: [] })).toBeNull();
  });
});

describe('reportLabelKey (#502)', () => {
  it('labels every confirmable report kind with its existing string', () => {
    expect(reportLabelKey('damage')).toBe('reportDamage');
    expect(reportLabelKey('bag_mismatch')).toBe('bagsMismatch');
    expect(reportLabelKey('breakdown')).toBe('problem_breakdown');
    expect(reportLabelKey('fee_dispute')).toBe('problem_fee_dispute');
  });
});

// #478: "No trips right now" is a claim. Before the first live fetch settles
// (or after it fails) the app does not know whether offers exist, so Home and
// Trips must not show that empty state next to the skeleton / error+Retry.
describe('noOffersKnown (#478)', () => {
  const live = { demoMode: false, knownOrders: 0, offers: 0, isLoading: false, isError: false };
  it('is false while the first live fetch is loading', () => {
    expect(noOffersKnown({ ...live, isLoading: true })).toBe(false);
  });
  it('is false after the first live fetch errors', () => {
    expect(noOffersKnown({ ...live, isError: true })).toBe(false);
  });
  it('is true once the fetch settled with zero offers', () => {
    expect(noOffersKnown(live)).toBe(true);
  });
  it('is true when orders are already known, even mid-refetch or on error', () => {
    expect(noOffersKnown({ ...live, knownOrders: 2, isLoading: true })).toBe(true);
    expect(noOffersKnown({ ...live, knownOrders: 2, isError: true })).toBe(true);
  });
  it('is true in demo mode (seeded store, no fetch)', () => {
    expect(noOffersKnown({ ...live, demoMode: true, isLoading: true })).toBe(true);
  });
  it('is false when offers exist', () => {
    expect(noOffersKnown({ ...live, offers: 1 })).toBe(false);
  });
});

describe('homeStatsKnown (#561)', () => {
  const live = { demoMode: false, knownOrders: 0, tripsSettled: false, hasTodayEarnings: false };
  it('offers and today are unknown while the first live fetches run', () => {
    expect(homeStatsKnown(live)).toEqual({ offers: false, today: false });
  });
  it('offers are known once the trips fetch settled, even with zero orders', () => {
    expect(homeStatsKnown({ ...live, tripsSettled: true })).toEqual({ offers: true, today: false });
  });
  it('offers stay known from already-loaded orders during a refetch/error', () => {
    expect(homeStatsKnown({ ...live, knownOrders: 3 }).offers).toBe(true);
  });
  it('today is known only with the server earnings bucket for today', () => {
    expect(homeStatsKnown({ ...live, tripsSettled: true, knownOrders: 3 }).today).toBe(false);
    expect(homeStatsKnown({ ...live, hasTodayEarnings: true }).today).toBe(true);
  });
  it('demo mode knows both from the seeded store', () => {
    expect(homeStatsKnown({ ...live, demoMode: true })).toEqual({ offers: true, today: true });
  });
  it('localTodayStats sums only delivered trips created today (demo fallback)', () => {
    const done = { ...base, state: 'delivered' as const, createdAt: 'today 7:30 AM' };
    const yesterday = { ...done, id: 'o2', createdAt: 'yesterday 4:45 PM', deliveryFeePaise: 99900 };
    const open = { ...base, id: 'o3', createdAt: 'today 9:00 AM' };
    expect(localTodayStats([done, yesterday, open])).toEqual({ trips: 1, earnedPaise: 15000 });
  });
});

describe('driverWaitingState (#472)', () => {
  it('a suspended driver is paused, not waiting for approval', () => {
    expect(driverWaitingState({ approved: false, status: 'suspended' })).toBe('suspended');
  });

  it('pending and status-less profiles keep waiting for approval', () => {
    expect(driverWaitingState({ approved: false, status: 'pending' })).toBe('pending');
    expect(driverWaitingState({ approved: false })).toBe('pending');
  });

  it('approved wins, even if a stale status rides along', () => {
    expect(driverWaitingState({ approved: true, status: 'approved' })).toBe('approved');
    expect(driverWaitingState({ approved: true })).toBe('approved');
  });
});

// #591: the Home Offers stat counted stored offers while offline, above the
// go-online empty state that hides them. Offline means no actionable offers.
describe('visibleOfferCount (#591)', () => {
  it('counts offers while online, matching the list below the stat', () => {
    expect(visibleOfferCount(true, 3)).toBe(3);
    expect(visibleOfferCount(true, 0)).toBe(0);
  });
  it('shows 0 while offline, even with offers still in the store', () => {
    expect(visibleOfferCount(false, 3)).toBe(0);
    expect(visibleOfferCount(false, 0)).toBe(0);
  });
  it('Home stat is wired through visibleOfferCount with the online state', () => {
    const { readFileSync } = require('fs') as typeof import('fs');
    const { join } = require('path') as typeof import('path');
    const home = readFileSync(join(__dirname, '..', 'app', 'home.tsx'), 'utf8');
    expect(home).toContain('visibleOfferCount(isOnline, offers.length)');
    expect(home).not.toContain('value={String(offers.length)}');
  });
});
