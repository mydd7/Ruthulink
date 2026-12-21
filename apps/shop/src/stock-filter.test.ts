import { LOW_STOCK_MAX, matchesStockFilter } from './stock-filter';

const row = (qty: number, listed = true, outOfStock = false) => ({ qty, listed, outOfStock });

describe('matchesStockFilter lowStock (#335)', () => {
  it('uses the StockBar low threshold of 5', () => {
    expect(LOW_STOCK_MAX).toBe(5);
  });

  it('includes listed rows with qty 1..5', () => {
    expect(matchesStockFilter(row(1), 'lowStock')).toBe(true);
    expect(matchesStockFilter(row(5), 'lowStock')).toBe(true);
  });

  it('excludes qty 0 (that is Out of stock) and qty above the threshold', () => {
    expect(matchesStockFilter(row(0), 'lowStock')).toBe(false);
    expect(matchesStockFilter(row(6), 'lowStock')).toBe(false);
    expect(matchesStockFilter(row(50), 'lowStock')).toBe(false);
  });

  it('excludes rows marked out of stock and unlisted rows', () => {
    expect(matchesStockFilter(row(3, true, true), 'lowStock')).toBe(false);
    expect(matchesStockFilter(row(3, false), 'lowStock')).toBe(false);
  });

  it('keeps the existing filters unchanged', () => {
    expect(matchesStockFilter(row(0), 'all')).toBe(true);
    expect(matchesStockFilter(row(3, false), 'all')).toBe(true);
    expect(matchesStockFilter(row(3), 'inStock')).toBe(true);
    expect(matchesStockFilter(row(3, true, true), 'inStock')).toBe(false);
    expect(matchesStockFilter(row(0), 'outOfStock')).toBe(true);
    expect(matchesStockFilter(row(3, true, true), 'outOfStock')).toBe(true);
    expect(matchesStockFilter(row(0, false), 'outOfStock')).toBe(false);
    expect(matchesStockFilter(row(0, false), 'notListed')).toBe(true);
    expect(matchesStockFilter(row(3), 'notListed')).toBe(false);
  });
});

describe('availability-only urea rows (#430)', () => {
  const urea = { qty: 50, listed: true, outOfStock: false, availabilityOnly: true };
  it('only appear under All, never as in/low/out/not-listed stock', () => {
    expect(matchesStockFilter(urea, 'all')).toBe(true);
    expect(matchesStockFilter(urea, 'inStock')).toBe(false);
    expect(matchesStockFilter(urea, 'lowStock')).toBe(false);
    expect(matchesStockFilter(urea, 'outOfStock')).toBe(false);
    expect(matchesStockFilter({ ...urea, listed: false }, 'notListed')).toBe(false);
  });
});
