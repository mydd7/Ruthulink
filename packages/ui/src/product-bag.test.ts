import { readFileSync } from 'fs';
import { join } from 'path';
import { productBagLayout } from './product-bag-layout';
import catalogue from '../../../data/products.json';

// Issue #311 (audit defect 15 remainder): ProductBag at thumbnail sizes
// (shop stock 48, farmer buy-again 64) must not cram brand + grade + weight
// text into a ~44-59dp wide bag. Small bags are compact: colour band for
// brand identity, grade as the one legible label, no weight line. Large
// bags (product card/detail) keep the full label.
//
// Issue #520 (Sathish's 2026-12-22 device screenshot): at card size 80 the
// old fixed fonts split FACTAMFOS and 20:20:0:13, split 10:26:26 mid-token,
// and the centred body overlapped the brand band. Card/detail bags now
// reserve a fixed two-line brand band + grade box and dynamically size the
// brand/grade so no token wraps or overlaps.
const src = readFileSync(join(__dirname, 'illustrations.tsx'), 'utf8');
const bag = src.slice(src.indexOf('export function ProductBag'), src.indexOf('/** Friendly empty-state'));

describe('ProductBag compact thumbnail (#311)', () => {
  it('has a compact mode for small sizes', () => {
    expect(productBagLayout({ brand: 'Gromor', grade: '10:26:26', size: 48 }).compact).toBe(true);
    expect(productBagLayout({ brand: 'Gromor', grade: '10:26:26', size: 64 }).compact).toBe(true);
    expect(productBagLayout({ brand: 'Gromor', grade: '10:26:26', size: 80 }).compact).toBe(false);
  });

  it('brand text and weight are hidden when compact', () => {
    expect(bag).toMatch(/compact \? null :/);
    expect(productBagLayout({ brand: 'Gromor', grade: '10:26:26', weightKg: 50, size: 64 }).showWeight).toBe(false);
  });

  it('grade stays as the single label and fits one line when compact', () => {
    expect(bag).toContain('adjustsFontSizeToFit');
    expect(bag).toMatch(/numberOfLines=\{compact \? 1 : 2\}/);
    for (const product of catalogue.products) {
      for (const size of [48, 64]) {
        const layout = productBagLayout({
          brand: product.brand ?? undefined,
          grade: product.grade ?? undefined,
          weightKg: product.weight_kg ?? undefined,
          size,
        });
        expect(layout.gradeLines).toBeLessThanOrEqual(1);
        expect(layout.gradeLongestSegmentWidth).toBeLessThanOrEqual(layout.gradeTextWidth);
      }
    }
  });
});

describe('ProductBag card/detail alignment (#520)', () => {
  it('keeps the screenshot rows whole on one line at badged-card size 80', () => {
    const factamfos = productBagLayout({ brand: 'FACTAMFOS', grade: '20:20:0:13', weightKg: 50, size: 80 });
    expect(factamfos.brandLines).toBe(1);
    expect(factamfos.gradeLines).toBe(1);

    const gromor = productBagLayout({ brand: 'Gromor', grade: '10:26:26', weightKg: 50, size: 80 });
    expect(gromor.brandLines).toBe(1);
    expect(gromor.gradeLines).toBe(1);
  });

  it('reserves identical band/body geometry across neighbouring cards', () => {
    const a = productBagLayout({ brand: 'FACTAMFOS', grade: '20:20:0:13', weightKg: 50, size: 80 });
    const b = productBagLayout({ brand: 'Jai Kisaan Navratna', grade: '14:35:14', weightKg: 50, size: 80 });
    expect(a.width).toBe(b.width);
    expect(a.height).toBe(b.height);
    expect(a.bandHeight).toBe(b.bandHeight);
    expect(a.gradeBoxHeight).toBe(b.gradeBoxHeight);
    expect(a.bodyHeight).toBe(b.bodyHeight);
  });

  it('every catalogue brand/grade fits card and detail bags without overlap', () => {
    for (const product of catalogue.products) {
      for (const size of [80, 104, 168]) {
        const layout = productBagLayout({
          brand: product.brand ?? undefined,
          grade: product.grade ?? undefined,
          weightKg: product.weight_kg ?? undefined,
          size,
        });
        // No mid-token split: the longest unbreakable segment fits the
        // available text width, and wrapping stays within the reserved
        // two-line band / grade box.
        expect(layout.brandLongestSegmentWidth).toBeLessThanOrEqual(layout.brandTextWidth);
        expect(layout.gradeLongestSegmentWidth).toBeLessThanOrEqual(layout.gradeTextWidth);
        expect(layout.brandLines).toBeLessThanOrEqual(2);
        expect(layout.gradeLines).toBeLessThanOrEqual(2);
        expect(layout.brandLines * layout.brandLineHeight).toBeLessThanOrEqual(layout.bandHeight);
        expect(layout.gradeLines * layout.gradeLineHeight).toBeLessThanOrEqual(layout.gradeBoxHeight);
        // No overlap: reserved sections exactly fill the bag and the body
        // content fits its reserved height.
        expect(layout.bandHeight + layout.bodyHeight + layout.footerHeight).toBeCloseTo(layout.height);
        expect(layout.bodyContentHeight).toBeLessThanOrEqual(layout.bodyHeight);
        expect(layout.brandFontSize).toBeGreaterThanOrEqual(7);
        expect(layout.gradeFontSize).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it('renders through the reserved layout, not fixed font sizes', () => {
    expect(bag).toContain('productBagLayout');
    expect(bag).toContain('height: layout.bandHeight');
    expect(bag).toContain('height: layout.gradeBoxHeight');
    expect(bag).toContain('fontSize: layout.brandFontSize');
    expect(bag).toContain('fontSize: layout.gradeFontSize');
  });
});
