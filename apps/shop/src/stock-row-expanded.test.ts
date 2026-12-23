import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #589: the Stock product row expands/collapses its editors, but the
// chevron was the only state cue — screen readers heard a plain button and
// could not tell open from closed. The row must pass its open state through
// AnimatedPressable's accessibilityState.expanded.
const stock = readFileSync(join(__dirname, '..', 'app', 'stock.tsx'), 'utf8');
const ui = readFileSync(
  join(__dirname, '..', '..', '..', 'packages', 'ui', 'src', 'index.tsx'), 'utf8');
const pressable = ui.slice(
  ui.indexOf('export function AnimatedPressable'), ui.indexOf('export function Screen'));

describe('shop Stock row expanded state (#589)', () => {
  it('AnimatedPressable exposes an optional expanded accessibility state', () => {
    expect(pressable).toContain('expanded');
    expect(pressable).toMatch(
      /accessibilityState=\{\{ disabled: !!disabled, selected, expanded \}\}/);
    // RN Web maps aria-expanded, not accessibilityState.expanded.
    expect(pressable).toContain('aria-expanded={expanded}');
  });

  it('Stock row passes the same open value that drives chevron and editors', () => {
    expect(stock).toContain('expanded={open}');
    // open already folds in force-open above-MRP / missing-price rows.
    expect(stock).toContain(
      'const open = expanded.has(row.product.id) || aboveMrp || missingPrice;');
  });
});
