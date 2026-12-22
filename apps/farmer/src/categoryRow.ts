/**
 * Products category row (#506). Home category tiles open
 * `/products?cat=<key>`, but the horizontal tile row always started at
 * the left: at 360px only ~3.7 of the seven 84dp tiles are visible, so
 * arriving with a later category (micronutrient / organic /
 * biofertiliser) filtered the list while the selected tile sat
 * off-screen and every visible tile looked unselected. An unknown cat
 * (stale/shared link) filtered to an empty list with nothing selected.
 * No React/native imports so this is unit-testable.
 */

/** Must match the CategoryTile width in @rythulink/ui (catTile) and the
 *  row gap in app/products.tsx. */
export const CATEGORY_TILE_WIDTH = 84;
export const CATEGORY_GAP = 4;

/** A known category key, else 'all' — never an empty, unselected list. */
export function resolveCategoryParam(
  param: string | undefined,
  keys: readonly string[],
): string {
  const key = (param ?? '').trim().toLowerCase();
  return keys.includes(key) ? key : 'all';
}

/**
 * Initial scroll offset that makes the tile at `index` fully visible in
 * a row `viewportWidth` wide. Tiles already fully visible need no
 * scroll; later tiles are centred where the content allows (the
 * ScrollView clamps the last tile to the end of the row).
 */
export function categoryScrollOffset(index: number, viewportWidth: number): number {
  if (index <= 0 || viewportWidth <= 0) return 0;
  const tileStart = index * (CATEGORY_TILE_WIDTH + CATEGORY_GAP);
  if (tileStart + CATEGORY_TILE_WIDTH <= viewportWidth) return 0;
  return Math.max(0, tileStart - (viewportWidth - CATEGORY_TILE_WIDTH) / 2);
}
