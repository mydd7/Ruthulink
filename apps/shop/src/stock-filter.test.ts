import { LOW_STOCK_MAX, matchesStockFilter, qtyPatch } from './stock-filter';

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

describe('qtyPatch restock (#418)', () => {
  it('clears the forced out-of-stock flag when restocking from 0', () => {
    expect(qtyPatch({ qty: 0, outOfStock: true }, 50)).toEqual({ qty: 50, outOfStock: false });
  });
  it('keeps a deliberate mark-out when adjusting qty above 0', () => {
    expect(qtyPatch({ qty: 50, outOfStock: true }, 60)).toEqual({ qty: 60, outOfStock: true });
  });
  it('leaves the flag alone when qty goes to or stays at 0', () => {
    expect(qtyPatch({ qty: 50, outOfStock: false }, 0)).toEqual({ qty: 0, outOfStock: false });
    expect(qtyPatch({ qty: 0, outOfStock: true }, 0)).toEqual({ qty: 0, outOfStock: true });
  });
});
