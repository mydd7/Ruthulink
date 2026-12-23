import { stockLoadState } from './stock-load-state';

describe('stockLoadState (#528)', () => {
  it('first load pending with no rows is loading', () => {
    expect(stockLoadState({ demo: false, isLoading: true, isError: false, rowCount: 0 }))
      .toBe('loading');
  });
  it('first load failed with no rows is a full error', () => {
    expect(stockLoadState({ demo: false, isLoading: false, isError: true, rowCount: 0 }))
      .toBe('error');
  });
  it('failed refresh with rows on screen is stale, not a full error', () => {
    expect(stockLoadState({ demo: false, isLoading: false, isError: true, rowCount: 42 }))
      .toBe('stale');
  });
  it('rows with no error, and demo mode, are ready', () => {
    expect(stockLoadState({ demo: false, isLoading: false, isError: false, rowCount: 42 }))
      .toBe('ready');
    expect(stockLoadState({ demo: true, isLoading: true, isError: true, rowCount: 0 }))
      .toBe('ready');
  });
});
