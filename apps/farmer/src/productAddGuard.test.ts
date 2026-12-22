import { readFileSync } from 'fs';
import { join } from 'path';

// #444: the product page's Add-to-cart double-tap guard (addedRef) was set
// on the first tap and never reset. The screen stays mounted in the stack
// under /cart, so after going back the enabled-looking Add bar silently
// did nothing. Source guard, like screenCopy.test.ts: the route component
// has router/query dependencies, so assert the focus-reset wiring directly.
const product = readFileSync(
  join(__dirname, '..', 'app', 'product', '[id].tsx'), 'utf8');

describe('product page Add-to-cart guard (#444)', () => {
  it('resets the double-tap guard when the screen regains focus', () => {
    expect(product).toContain('useFocusEffect');
    expect(product).toMatch(/useFocusEffect\([\s\S]*?addedRef\.current = false/);
  });

  it('still guards the tap itself against double-taps', () => {
    expect(product).toContain('if (!chosen || addedRef.current) return;');
    expect(product).toContain('addedRef.current = true;');
  });
});
