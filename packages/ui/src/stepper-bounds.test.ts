import { readFileSync } from 'fs';
import { join } from 'path';

// Epic #249 / #323: Stepper buttons at min/max must read as disabled —
// muted, no press spring/haptic, accessibilityState disabled — instead of
// looking enabled while silently clamping.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const stepper = src.slice(src.indexOf('export function Stepper'), src.indexOf('export function AddButton'));

describe('Stepper bounds (#323)', () => {
  it('disables each button at its bound', () => {
    expect(stepper).toContain('value <= min');
    expect(stepper).toContain('value >= max');
    expect(stepper).toMatch(/disabled=\{atBound\}/);
  });

  it('mutes the disabled button instead of the accent colour', () => {
    expect(stepper).toMatch(/atBound \? tokens\.border : theme\.accent/);
    expect(stepper).toMatch(/atBound \? tokens\.muted : '#fff'/);
  });
});
