import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #303 (audit defect 13): the EN farmer/delivery home header
// subtitles wrapped with a one-word orphan line ("...near / you",
// "...to you / directly") at 360px, and the orange decorative hero
// circle was bottom-anchored so it peeked out behind the search pill
// overlapping the header's bottom edge.
const ui = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const en = readFileSync(join(__dirname, '..', '..', 'i18n', 'src', 'en.ts'), 'utf8');
const illustrations = readFileSync(join(__dirname, 'illustrations.tsx'), 'utf8');

function enString(key: string): string {
  const m = en.match(new RegExp(`${key}: '([^']*)'`));
  if (!m) throw new Error(`missing ${key}`);
  return m[1]!;
}

describe('header subtitle orphan + hero circle (issue #303)', () => {
  it('EN home subtitles are short enough for one line at 360px', () => {
    // headerSub is 16.5dp semibold in a 320dp inner width at 360px;
    // the old 41/50-char strings orphaned. Keep both <= 40 chars.
    expect(enString('farmerHomeSub').length).toBeLessThanOrEqual(40);
    expect(enString('deliveryHomeSub').length).toBeLessThanOrEqual(40);
  });

  it('EN home subtitles keep their meaning', () => {
    expect(enString('farmerHomeSub')).toMatch(/licensed/i);
    expect(enString('farmerHomeSub')).toMatch(/near you/i);
    expect(enString('deliveryHomeSub')).toMatch(/directly/i);
  });

  it('orange hero circle is not bottom-anchored behind the search pill', () => {
    const m = ui.match(/heroCircleB: \{([^}]*)\}/);
    expect(m).not.toBeNull();
    expect(m![1]).not.toContain('bottom');
  });

  it('field motif has no amber sun dot peeking behind the search pill', () => {
    const motif = illustrations.slice(illustrations.indexOf('export function FieldMotif'));
    expect(motif.slice(0, motif.indexOf('export', 10))).not.toContain('255,176,32');
  });
});
