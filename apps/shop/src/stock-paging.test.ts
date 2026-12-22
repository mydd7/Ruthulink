import { STOCK_PAGE_SIZE, stockPage } from './stock-paging';

const rows = Array.from({ length: 92 }, (_, i) => ({ id: `p${i}` }));

describe('shop stock list paging (#492)', () => {
  it('renders one page of the 92-product catalogue first', () => {
    const { shown, remaining } = stockPage(rows, STOCK_PAGE_SIZE, () => false);
    expect(shown).toHaveLength(STOCK_PAGE_SIZE);
    expect(shown[0]!.id).toBe('p0');
    expect(remaining).toBe(92 - STOCK_PAGE_SIZE);
  });

  it('show more reveals the next page and ends at zero remaining', () => {
    expect(stockPage(rows, STOCK_PAGE_SIZE * 2, () => false).shown).toHaveLength(STOCK_PAGE_SIZE * 2);
    const all = stockPage(rows, STOCK_PAGE_SIZE * 10, () => false);
    expect(all.shown).toHaveLength(92);
    expect(all.remaining).toBe(0);
  });

  it('dirty/expanded rows past the cut stay visible, order preserved', () => {
    const { shown, remaining } = stockPage(rows, STOCK_PAGE_SIZE, (r) => r.id === 'p50' || r.id === 'p91');
    expect(shown.map((r) => r.id)).toContain('p50');
    expect(shown.map((r) => r.id)).toContain('p91');
    expect(shown).toHaveLength(STOCK_PAGE_SIZE + 2);
    expect(shown[shown.length - 1]!.id).toBe('p91');
    expect(remaining).toBe(92 - STOCK_PAGE_SIZE - 2);
  });

  it('short lists and a zero limit never hide kept rows', () => {
    expect(stockPage(rows.slice(0, 3), STOCK_PAGE_SIZE, () => false).remaining).toBe(0);
    const kept = stockPage(rows, 0, (r) => r.id === 'p7');
    expect(kept.shown.map((r) => r.id)).toEqual(['p7']);
    expect(kept.remaining).toBe(91);
  });
});
