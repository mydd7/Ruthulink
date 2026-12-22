import {
  CATEGORY_GAP, CATEGORY_TILE_WIDTH, categoryScrollOffset, resolveCategoryParam,
} from './categoryRow';

const KEYS = ['all', 'straight', 'complex', 'water_soluble', 'micronutrient', 'organic', 'biofertiliser'];

describe('products category row (#506)', () => {
  it('unknown or missing cat falls back to All instead of an empty list', () => {
    expect(resolveCategoryParam('organic', KEYS)).toBe('organic');
    expect(resolveCategoryParam(' Organic ', KEYS)).toBe('organic');
    expect(resolveCategoryParam('xyz', KEYS)).toBe('all');
    expect(resolveCategoryParam('', KEYS)).toBe('all');
    expect(resolveCategoryParam(undefined, KEYS)).toBe('all');
  });

  it('tiles already fully visible need no scroll', () => {
    // 360px screen, ~328px row: All/Straight/Complex fit (84dp tiles).
    expect(categoryScrollOffset(0, 328)).toBe(0);
    expect(categoryScrollOffset(2, 328)).toBe(0);
    expect(categoryScrollOffset(-1, 328)).toBe(0);
    expect(categoryScrollOffset(5, 0)).toBe(0);
  });

  it('later categories scroll so the selected tile is fully visible', () => {
    const contentWidth = KEYS.length * CATEGORY_TILE_WIDTH + (KEYS.length - 1) * CATEGORY_GAP;
    for (const viewport of [328, 358]) { // 360px and 390px screens, minus padding
      for (let index = 0; index < KEYS.length; index++) {
        const maxOffset = Math.max(0, contentWidth - viewport);
        const offset = Math.min(categoryScrollOffset(index, viewport), maxOffset);
        const tileStart = index * (CATEGORY_TILE_WIDTH + CATEGORY_GAP);
        expect(tileStart - offset).toBeGreaterThanOrEqual(0);
        expect(tileStart - offset + CATEGORY_TILE_WIDTH).toBeLessThanOrEqual(viewport);
      }
    }
    // Organic (index 5) is centred, not just peeking in from the right edge.
    expect(categoryScrollOffset(5, 328)).toBe(318);
  });
});
