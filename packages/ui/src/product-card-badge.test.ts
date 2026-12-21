import { readFileSync } from 'fs';
import { join } from 'path';

// Epic #249 / issue #278: the availability-only / pickup-only badge on the
// farmer product card overlaid the bag visual top-left and wrapped over the
// grade (urea 46:0:0), EN + TE at 360/390px. The badge must sit in a strip
// below a shrunken bag so brand/grade/weight stay fully visible, on one
// line, with card height unchanged.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');

describe('product card badge (packages/ui)', () => {
  it('badge strip is anchored to the visual bottom, not over the bag', () => {
    const m = src.match(/productBadge:\s*\{([^}]*)\}/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain('bottom: 0');
    expect(m![1]).not.toContain('top:');
  });

  it('bag/art shrinks when a badge is present so nothing is covered', () => {
    expect(src).toContain('size={badge ? 80 : 104}');
  });

  it('compact badge label is single-line with font auto-fit', () => {
    expect(src).toContain('numberOfLines={compact || singleLine ? 1 : undefined}');
    expect(src).toContain('adjustsFontSizeToFit={compact}');
  });
});
