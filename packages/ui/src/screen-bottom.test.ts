import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #288 (epic #249, audit defect 9): Screen's gradient fade above the
// bottom bar must not cover the last scroll content at rest. The content
// bottom padding with a bottom bar must exceed the fade height.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');

describe('Screen bottom fade clearance (#288)', () => {
  it('defines one fade height used by the fade style', () => {
    expect(src).toContain('BOTTOM_FADE_HEIGHT');
    expect(src).toMatch(/bottomFade: \{[^}]*top: -BOTTOM_FADE_HEIGHT, height: BOTTOM_FADE_HEIGHT/);
  });

  it('reserves more than the fade height below content when a bottom bar is present', () => {
    expect(src).toMatch(/paddingBottom: bottom \? BOTTOM_FADE_HEIGHT \+ \d+ : 24/);
  });
});
