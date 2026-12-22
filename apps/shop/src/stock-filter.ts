export type StockFilter = 'all' | 'inStock' | 'lowStock' | 'outOfStock' | 'notListed';

/**
 * Same low threshold StockBar already colour-codes coral (qty <= 5) in
 * @rythulink/ui, so the filter and the bar agree on what "low" means.
 */
export const LOW_STOCK_MAX = 5;

export interface StockFilterRow {
  qty: number;
  listed: boolean;
  outOfStock: boolean;
}

export const matchesStockFilter = (r: StockFilterRow, f: StockFilter): boolean => {
  // Listed required, like low/out below (#540): an unlisted row with a
  // draft quantity is not orderable until saved, so it belongs only to
  // All + Not listed — never double-counted as In stock too.
  if (f === 'inStock') return r.listed && r.qty > 0 && !r.outOfStock;
  // Running low but still sellable; qty 0 belongs to Out of stock only.
  if (f === 'lowStock') return r.listed && !r.outOfStock && r.qty > 0 && r.qty <= LOW_STOCK_MAX;
  if (f === 'outOfStock') return r.listed && (r.qty === 0 || r.outOfStock);
  if (f === 'notListed') return !r.listed;
  return true;
};

/**
 * Collapsed-row summary kind (#540): an unlisted row reads Not listed
 * even with a draft quantity typed in — "bags in stock" is only true
 * once the row is saved and farmers can order it.
 */
export type StockSummaryKind = 'notListed' | 'inStock' | 'outOfStock';

export const stockSummaryKind = (r: StockFilterRow): StockSummaryKind => {
  if (!r.listed) return 'notListed';
  return r.qty > 0 && !r.outOfStock ? 'inStock' : 'outOfStock';
};

/**
 * Saving qty 0 forces out_of_stock=true on the server even if the owner
 * never touched the toggle, so restocking (qty 0 -> >0) must clear the
 * flag or the shop stays unorderable while the owner thinks they
 * restocked. A deliberate mark-out at qty > 0 is left untouched.
 */
export const qtyPatch = (
  row: { qty: number; outOfStock: boolean },
  qty: number,
): { qty: number; outOfStock: boolean } => ({
  qty,
  outOfStock: row.qty === 0 && qty > 0 ? false : row.outOfStock,
});
