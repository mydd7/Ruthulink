import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #282: category tile labels must share one visual centre whether
// they wrap to two lines or stay on one. The label sits in a fixed-height
// centred box instead of top-aligning inside a min-height text style.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');

describe('category tile label centring (issue #282)', () => {
  it('label renders inside the centred label box', () => {
    expect(src).toContain('<View style={s.catLabelBox}>');
    expect(src).toMatch(/catLabelBox: \{ height: 36, justifyContent: 'center' \}/);
  });

  it('tile touch target stays 84x108', () => {
    expect(src).toMatch(/catTile: \{\s*\n?\s*width: 84, height: 108/);
  });
});
