import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #327 (epic #249 / Design v4 #290): the language choice is the first
// tap in all three apps. The selected card must not gain a border the
// unselected card lacks (content shifts), the check badge must spring in
// (reduced-motion snapped), and selection must reach accessibility.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const picker = src.slice(src.indexOf('export function LanguagePicker'), src.indexOf('export function OfflineBanner'));
const pressable = src.slice(src.indexOf('export function AnimatedPressable'), src.indexOf('export function Screen'));

describe('LanguagePicker (#327)', () => {
  it('reserves the same border width on selected and unselected cards', () => {
    // Base card style carries the width; the selected branch must not add one.
    expect(src).toMatch(/langCard: \{[^}]*borderWidth: 2\.5/);
    expect(picker).not.toContain('borderWidth');
  });

  it('exposes selection to accessibility', () => {
    expect(pressable).toContain('selected');
    expect(pressable).toMatch(/accessibilityState=\{\{ disabled: !!disabled, selected, expanded \}\}/);
    expect(picker).toContain('selected={selected}');
  });

  it('springs the check badge in, snapped under reduced motion', () => {
    expect(picker).toMatch(/entering=\{reduced \? undefined : ZoomIn/);
  });
});
