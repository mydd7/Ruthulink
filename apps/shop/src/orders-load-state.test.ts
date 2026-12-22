import {
  ordersLoadState, showOrderFilterCounts, showStaleOrderDetailNotice, showStaleOrdersNotice,
} from './orders-load-state';

describe('ordersLoadState (#410)', () => {
  it('first load pending with nothing cached is loading, not empty', () => {
    expect(ordersLoadState({ demo: false, isLoading: true, isError: false, count: 0 }))
      .toBe('loading');
  });

  it('first load failed with nothing cached is error, not empty', () => {
    expect(ordersLoadState({ demo: false, isLoading: false, isError: true, count: 0 }))
      .toBe('error');
  });

  it('cached orders win over a refetch error or pending refetch', () => {
    expect(ordersLoadState({ demo: false, isLoading: false, isError: true, count: 3 }))
      .toBe('ready');
    expect(ordersLoadState({ demo: false, isLoading: true, isError: false, count: 3 }))
      .toBe('ready');
  });

  it('demo and settled empty results are ready (genuine empty state)', () => {
    expect(ordersLoadState({ demo: true, isLoading: true, isError: true, count: 0 }))
      .toBe('ready');
    expect(ordersLoadState({ demo: false, isLoading: false, isError: false, count: 0 }))
      .toBe('ready');
  });
});

describe('showStaleOrdersNotice (#524)', () => {
  const base = { demo: false, isError: true, count: 3 };
  it('warns when a refresh failed but earlier orders are on screen', () => {
    expect(showStaleOrdersNotice(base)).toBe(true);
  });
  it('does not warn on success, demo, or when nothing was ever loaded', () => {
    // count 0 + error is the full error state, not a stale list.
    expect(showStaleOrdersNotice({ ...base, isError: false })).toBe(false);
    expect(showStaleOrdersNotice({ ...base, demo: true })).toBe(false);
    expect(showStaleOrdersNotice({ ...base, count: 0 })).toBe(false);
  });
});

describe('showOrderFilterCounts (#516)', () => {
  it('hides chip counts while the first fetch is pending or failed with nothing cached', () => {
    expect(showOrderFilterCounts({ demo: false, isLoading: true, isError: false, count: 0 }))
      .toBe(false);
    expect(showOrderFilterCounts({ demo: false, isLoading: false, isError: true, count: 0 }))
      .toBe(false);
  });

  it('shows counts once settled (genuine zero), in demo, and with cached orders', () => {
    expect(showOrderFilterCounts({ demo: false, isLoading: false, isError: false, count: 0 }))
      .toBe(true);
    expect(showOrderFilterCounts({ demo: true, isLoading: true, isError: true, count: 0 }))
      .toBe(true);
    expect(showOrderFilterCounts({ demo: false, isLoading: true, isError: false, count: 2 }))
      .toBe(true);
    expect(showOrderFilterCounts({ demo: false, isLoading: false, isError: true, count: 2 }))
      .toBe(true);
  });
});

describe('showStaleOrderDetailNotice (#619)', () => {
  const base = { demo: false, isError: true, hasOrder: true };
  it('warns when the order refresh failed but a cached order is on screen', () => {
    expect(showStaleOrderDetailNotice(base)).toBe(true);
  });
  it('does not warn on success, demo, or with no cached order', () => {
    // No cached order + error is the full error state, not a stale detail.
    expect(showStaleOrderDetailNotice({ ...base, isError: false })).toBe(false);
    expect(showStaleOrderDetailNotice({ ...base, demo: true })).toBe(false);
    expect(showStaleOrderDetailNotice({ ...base, hasOrder: false })).toBe(false);
  });
});
