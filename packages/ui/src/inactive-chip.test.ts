import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #305 (audit defect 15): a chip that does nothing must not look or
// announce itself as a button, and greeting headers carry no emoji.
const ui = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const chip = ui.slice(ui.indexOf('export function Chip'), ui.indexOf('export function CategoryTile'));

describe('inactive chip honesty (#305)', () => {
  it('Chip without onPress (or disabled) renders no pressable', () => {
    expect(chip).toContain('if (!onPress || disabled)');
    // The inactive branch returns a plain View before any AnimatedPressable.
    const inactive = chip.slice(chip.indexOf('if (!onPress || disabled)'));
    expect(inactive.indexOf('<View')).toBeLessThan(inactive.indexOf('AnimatedPressable'));
    expect(inactive).toContain('accessibilityState={{ disabled: true,');
  });

  it('inactive chip has no shadow and a dashed muted border', () => {
    const inactive = chip.slice(chip.indexOf('if (!onPress || disabled)'), chip.indexOf('<AnimatedPressable'));
    expect(inactive).not.toContain('shadowSm');
    expect(inactive).toContain("borderStyle: 'dashed'");
  });

  it('no emoji in profile greeting headers', () => {
    for (const rel of [
      '../../../apps/farmer/app/profile.tsx',
      '../../../apps/shop/src/common-screens.tsx',
      '../../../apps/delivery/src/common-screens.tsx',
    ]) {
      const src = readFileSync(join(__dirname, rel), 'utf8');
      expect(src).not.toContain('🙏');
    }
  });
});
