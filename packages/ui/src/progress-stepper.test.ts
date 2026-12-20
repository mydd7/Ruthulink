import { readFileSync } from 'fs';
import { join } from 'path';

// Epic #249 / #321: ProgressStepper's fill must animate transform only
// (AGENTS.md: transform/opacity only, low-cost Android smooth) and must
// snap to the real progress on first mount instead of replaying from zero.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const stepper = src.slice(src.indexOf('export function ProgressStepper'));
const body = stepper.slice(0, stepper.indexOf('\n}\n'));

describe('ProgressStepper fill animation (#321)', () => {
  it('does not animate a layout property (height)', () => {
    expect(body).not.toMatch(/useAnimatedStyle\(\(\) => \(\{ height:/);
  });

  it('animates scaleY from the top instead', () => {
    expect(body).toContain('scaleY');
    expect(body).toContain("transformOrigin: 'top'");
  });

  it('snaps on first mount, animates only on progress change', () => {
    expect(body).toContain('mounted');
  });
});
