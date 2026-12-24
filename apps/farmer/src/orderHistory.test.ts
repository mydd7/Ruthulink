import { readFileSync } from 'fs';
import { join } from 'path';
import { hasOlderOrders, mergeOrderPages, showStaleOrderNotice, showStaleOrdersNotice, staleOrderRetryState } from './orderHistory';

const o = (id: string) => ({ id }) as never;

describe('order history paging (#367)', () => {
  it('appends the next page deduped by id, keeping newest-first order', () => {
    const merged = mergeOrderPages([o('3'), o('2')], [o('2'), o('1')]);
    expect(merged.map((x: { id: string }) => x.id)).toEqual(['3', '2', '1']);
  });

  it('only offers older orders after a full page', () => {
    expect(hasOlderOrders(100, 100)).toBe(true);
    expect(hasOlderOrders(99, 100)).toBe(false);
    expect(hasOlderOrders(0, 100)).toBe(false);
  });
});

describe('stale orders notice (#518)', () => {
  const base = { loggedIn: true, demoMode: false, isError: true, orderCount: 2 };
  it('warns when a refresh failed but an older list is on screen', () => {
    expect(showStaleOrdersNotice(base)).toBe(true);
  });
  it('does not warn on success, empty list (full error state), guest or demo', () => {
    expect(showStaleOrdersNotice({ ...base, isError: false })).toBe(false);
    expect(showStaleOrdersNotice({ ...base, orderCount: 0 })).toBe(false);
    expect(showStaleOrdersNotice({ ...base, loggedIn: false })).toBe(false);
    expect(showStaleOrdersNotice({ ...base, demoMode: true })).toBe(false);
  });
});

describe('stale order detail notice (#623)', () => {
  const base = { loggedIn: true, demoMode: false, isError: true, hasOrder: true };
  it('warns when a refresh failed but a cached order is on screen', () => {
    expect(showStaleOrderNotice(base)).toBe(true);
  });
  it('does not warn on success, no cached order (full error state), guest or demo', () => {
    expect(showStaleOrderNotice({ ...base, isError: false })).toBe(false);
    expect(showStaleOrderNotice({ ...base, hasOrder: false })).toBe(false);
    expect(showStaleOrderNotice({ ...base, loggedIn: false })).toBe(false);
    expect(showStaleOrderNotice({ ...base, demoMode: true })).toBe(false);
  });
  it('order detail screen wires the notice with retry', () => {
    const screen = readFileSync(join(__dirname, '..', 'app', 'order', '[id].tsx'), 'utf8');
    expect(screen).toContain('showStaleOrderNotice({');
    expect(screen).toContain("t('networkError')");
    expect(screen).toContain('staleOrderRetryState(query.isFetching)');
    expect(screen).toContain('disabled={retryState.disabled}');
    expect(screen).toContain('label={t(retryState.labelKey)}');
  });
});

describe('stale order retry busy state (#705)', () => {
  it('disables Retry and shows the loading label while refetching', () => {
    expect(staleOrderRetryState(true)).toEqual({ disabled: true, labelKey: 'loading' });
  });
  it('enables Retry with the retry label when idle', () => {
    expect(staleOrderRetryState(false)).toEqual({ disabled: false, labelKey: 'retry' });
  });
});
