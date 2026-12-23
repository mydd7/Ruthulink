import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #488: Home Buy-again re-checks live stock/price over the network,
// but while that fetch was in flight the button only dimmed — it was not
// disabled and quickReorder had no in-flight guard. On slow 3G a second
// tap ran a second fetch + addToCart, silently doubling the cart qty;
// tapping two cards at once raced two shops and the second add cleared
// the first line. Source guard like homeSearchState.test.ts: Home is a
// route component with router/session/query dependencies.
const home = readFileSync(join(__dirname, '..', 'app', 'home.tsx'), 'utf8');
const reorder = home.slice(
  home.indexOf('const quickReorder'),
  home.indexOf('const statusBadge'),
);
// Anchor updated for #593: the button label is now composed by
// buyAgainButtonLabel (shop/price/qty included), same button element.
const buyAgainButton = home.slice(
  home.indexOf('accessibilityLabel={buyAgainButtonLabel({'),
  home.indexOf('</AnimatedPressable>', home.indexOf('accessibilityLabel={buyAgainButtonLabel({'),
  ),
);

describe('farmer home buy-again double-tap guard (#488)', () => {
  it('ignores taps while a reorder is already in flight', () => {
    expect(reorder).toContain('if (reorderingRef.current) return;');
    expect(reorder).toContain('reorderingRef.current = true;');
    expect(reorder).toContain('reorderingRef.current = false;');
  });

  it('disables every buy-again button while any reorder is in flight', () => {
    expect(buyAgainButton).toContain('disabled={reordering !== null}');
  });

  it('shows the loading label on the tapped card so the tap reads as registered', () => {
    expect(buyAgainButton).toContain("reordering === item.product.id ? t('loading') : t('buyAgain')");
  });
});
