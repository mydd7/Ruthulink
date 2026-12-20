import { readFileSync } from 'fs';
import { join } from 'path';

// #309 (epic #249 / Design v4 #290, audit defect 15): carousel dots must
// animate transform/opacity only (AGENTS.md), never switch layout width —
// a width switch also shifts neighbouring dots as the page changes.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const carousel = src.slice(src.indexOf('function CarouselDot'), src.indexOf('// --- Toast'));

describe('PromoCarousel dots (#309)', () => {
  it('does not switch dot width between active and inactive', () => {
    expect(carousel).not.toMatch(/width:\s*(22|8)\b/);
  });

  it('scales the active dot with a transform in a fixed-size slot', () => {
    expect(carousel).toContain('scaleX');
    expect(src).toMatch(/carouselDotSlot:\s*\{[^}]*width:\s*22/);
  });

  it('snaps instead of animating under reduced motion', () => {
    expect(carousel).toMatch(/reduced \? 0 : \d+/);
  });
});
