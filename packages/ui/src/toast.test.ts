import { readFileSync } from 'fs';
import { join } from 'path';

// #297 (epic #249): the toast floats over the cart bar / bottom actions for
// 2.6s. It must never swallow the tap meant for what is beneath it
// (AGENTS.md: entrances never swallow taps), and it should leave with a
// short fade instead of vanishing mid-screen.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const toast = src.slice(src.indexOf('export function ToastHost'), src.indexOf('SuccessOverlay'));

describe('toast tap passthrough (#297)', () => {
  it('toast lets taps pass through to the cart bar / tabs beneath', () => {
    expect(toast).toContain('pointerEvents="none"');
  });

  it('toast exits with a reduced-motion-guarded fade', () => {
    const exiting = toast.match(/exiting=\{([^}]*)\}/);
    expect(exiting).not.toBeNull();
    expect(exiting![1]).toContain('reduced');
    expect(exiting![1]).toContain('FadeOut');
  });
});
