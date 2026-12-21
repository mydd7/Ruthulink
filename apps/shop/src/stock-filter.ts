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
  /** Urea: availability-only, never stocked or sold here (#430). */
  availabilityOnly?: boolean;
}

export const matchesStockFilter = (r: StockFilterRow, f: StockFilter): boolean => {
  // Availability-only rows are not stock: All only, never counted as
  // in/low/out/not-listed.
  if (r.availabilityOnly) return f === 'all';
  if (f === 'inStock') return r.qty > 0 && !r.outOfStock;
  // Running low but still sellable; qty 0 belongs to Out of stock only.
  if (f === 'lowStock') return r.listed && !r.outOfStock && r.qty > 0 && r.qty <= LOW_STOCK_MAX;
  if (f === 'outOfStock') return r.listed && (r.qty === 0 || r.outOfStock);
  if (f === 'notListed') return !r.listed;
  return true;
};
