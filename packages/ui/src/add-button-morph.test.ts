import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #331 (epic #249): tapping ADD swapped the amber button for the
// green qty stepper in a single frame — no transition on the most-tapped
// farmer control. The swap now springs (transform only), but ONLY when
// qty crosses zero after mount: a product grid mounting/scrolling must
// not pop every ADD button, and reduced motion keeps the instant swap.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const start = src.indexOf('export function AddButton');
const end = src.indexOf('export function ProductCard');
const addButton = src.slice(start, end);

describe('AddButton ADD <-> stepper morph (#331)', () => {
  it('tracks the previous qty so mount is distinguishable from a zero-crossing', () => {
    expect(start).toBeGreaterThan(-1);
    expect(addButton).toContain('prevQty');
    expect(addButton).toMatch(/crossedZero\s*=/);
  });

  it('springs a transform-only morph on zero-crossing, instant under reduced motion', () => {
    expect(addButton).toMatch(/crossedZero && !reduced/);
    expect(addButton).toContain('withSpring(1');
    expect(addButton).toMatch(/transform: \[\{ scale: morph\.value \}\]/);
    // No entrance animation: list mount/scroll must not animate ADD buttons.
    expect(addButton).not.toMatch(/entering=\{[^}]*crossedZero/);
  });
});
