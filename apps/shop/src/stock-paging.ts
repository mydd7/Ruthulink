/**
 * Stock list paging (#492). The catalogue is 92 products; rendering every
 * card at once is slow on low-cost Android phones. Page the visible rows
 * like claim search / the village picker, but never hide a row the owner
 * is editing (dirty) or has expanded past the page cut — Save's
 * invalid-price row must stay on screen.
 */
export const STOCK_PAGE_SIZE = 20;

export function stockPage<T>(
  visible: T[],
  limit: number,
  keep: (row: T) => boolean,
): { shown: T[]; remaining: number } {
  const shown = visible.filter((row, index) => index < Math.max(0, limit) || keep(row));
  return { shown, remaining: visible.length - shown.length };
}
