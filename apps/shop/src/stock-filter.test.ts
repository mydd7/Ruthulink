import { LOW_STOCK_MAX, markSaved, matchesStockFilter, qtyPatch } from './stock-filter';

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

describe('markSaved edit-during-save (#547)', () => {
  const draft = (over: Partial<{ qty: number; priceText: string; outOfStock: boolean; listed: boolean }> = {}) => ({
    qty: 10, priceText: '1350', outOfStock: false, listed: false,
    initial: { qty: 5, priceText: '1300', outOfStock: false },
    ...over,
  });
  const dirtyVs = (r: ReturnType<typeof draft>) => r.qty !== r.initial.qty
    || r.priceText !== r.initial.priceText || r.outOfStock !== r.initial.outOfStock;

  it('keeps edits made while saving dirty against the sent snapshot', () => {
    // Sent qty 10 / ₹1350 at tap; owner then typed qty 12 / ₹1400 mid-save.
    const saved = markSaved(draft({ qty: 12, priceText: '1400' }),
      { qty: 10, priceText: '1350', outOfStock: false });
    expect(saved.listed).toBe(true);
    expect(saved.initial).toEqual({ qty: 10, priceText: '1350', outOfStock: false });
    expect(saved.qty).toBe(12);
    expect(saved.priceText).toBe('1400');
    expect(dirtyVs(saved)).toBe(true);
  });

  it('marks an unedited row clean', () => {
    const saved = markSaved(draft(), { qty: 10, priceText: '1350', outOfStock: false });
    expect(saved.listed).toBe(true);
    expect(dirtyVs(saved)).toBe(false);
  });

  it('qty 0 sent forces outOfStock in initial and in an unedited draft', () => {
    const saved = markSaved(draft({ qty: 0 }), { qty: 0, priceText: '1350', outOfStock: false });
    expect(saved.initial.outOfStock).toBe(true);
    expect(saved.outOfStock).toBe(true);
    expect(dirtyVs(saved)).toBe(false);
  });

  it('keeps a toggle flipped while saving dirty', () => {
    const saved = markSaved(draft({ outOfStock: true }),
      { qty: 10, priceText: '1350', outOfStock: false });
    expect(saved.outOfStock).toBe(true);
    expect(saved.initial.outOfStock).toBe(false);
    expect(dirtyVs(saved)).toBe(true);
  });
});
