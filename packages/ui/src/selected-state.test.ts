import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #569: Chip and CategoryTile accepted `selected` for styling only
// and dropped it before the pressable, so a screen-reader farmer could not
// tell which category filter / village / rating was active. AnimatedPressable
// already exposes `selected` via accessibilityState (LanguagePicker passes
// it); both controls must pass it through too.
const ui = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const chip = ui.slice(ui.indexOf('export function Chip'), ui.indexOf('export function CategoryTile'));
const tile = ui.slice(
  ui.indexOf('export function CategoryTile'),
  ui.indexOf('export function SearchBar'),
);
// Issue #681: pressable Card had no `selected` prop at all, so a chosen
// product shop offer was border/tint/badge only.
const card = ui.slice(
  ui.indexOf('export function Card'),
  ui.indexOf('export const Display'),
);

describe('selected state reaches screen readers (#569)', () => {
  it('pressable Chip passes selected to AnimatedPressable', () => {
    const pressable = chip.slice(chip.indexOf('<AnimatedPressable'));
    expect(pressable).toContain('selected={selected}');
  });

  it('CategoryTile passes selected to AnimatedPressable', () => {
    expect(tile).toContain('<AnimatedPressable');
    expect(tile.slice(tile.indexOf('<AnimatedPressable'))).toContain('selected={selected}');
  });

  it('pressable Card passes selected to AnimatedPressable (#681)', () => {
    expect(card.slice(card.indexOf('<AnimatedPressable')))
      .toContain('selected={selected}');
  });

  it('AnimatedPressable still exposes selected via accessibilityState', () => {
    expect(ui).toContain('accessibilityState={{ disabled: !!disabled, selected, expanded }}');
  });
});
