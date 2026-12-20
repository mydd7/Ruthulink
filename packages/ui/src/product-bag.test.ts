import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #311 (audit defect 15 remainder): ProductBag at thumbnail sizes
// (shop stock 48, farmer buy-again 64) must not cram brand + grade + weight
// text into a ~37-50dp wide bag. Small bags are compact: colour band for
// brand identity, grade as the one legible label, no weight line. Large
// bags (product card/detail) keep the full label.
const src = readFileSync(join(__dirname, 'illustrations.tsx'), 'utf8');
const bag = src.slice(src.indexOf('export function ProductBag'), src.indexOf('/** Friendly empty-state'));

describe('ProductBag compact thumbnail (#311)', () => {
  it('has a compact mode for small sizes', () => {
    expect(bag).toMatch(/const compact = size <= 64/);
  });

  it('brand text and weight are hidden when compact', () => {
    expect(bag).toMatch(/compact \? null :/);
    expect(bag).toMatch(/!compact && weightKg/);
  });

  it('grade stays as the single label and auto-fits one line when compact', () => {
    expect(bag).toContain('adjustsFontSizeToFit');
    expect(bag).toMatch(/numberOfLines=\{compact \? 1 : 2\}/);
  });
});
