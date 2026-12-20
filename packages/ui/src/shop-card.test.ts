import { readFileSync } from 'fs';
import { join } from 'path';

// Epic #249 / issue #286: nearby-shop rail cards must be equal height and
// must not jump when shop-status pills load. That needs reserved slots:
// 2-line name, 2-line meta (village/mandal/distance honesty must not be
// ellipsised away), and a pill row with a minimum height even when empty.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');

function styleBlock(name: string): string {
  const m = src.match(new RegExp(`${name}: \\{([^}]*)\\}`));
  expect(m).not.toBeNull();
  return m![1]!;
}

describe('ShopCard equal-height rail slots (#286)', () => {
  it('reserves a 2-line shop-name slot', () => {
    // shopName lineHeight 24 x 2 lines
    expect(styleBlock('shopName')).toContain('minHeight: 48');
  });

  it('reserves a 2-line meta slot', () => {
    // caption lineHeight 20 x 2 lines
    expect(styleBlock('shopMeta')).toContain('minHeight: 40');
    expect(src).toContain('s.shopMeta');
  });

  it('reserves pill-row height so status pills do not shift layout', () => {
    // Badge: lineHeight 19 + paddingVertical 5 x 2 = 29
    expect(styleBlock('pillRow')).toContain('minHeight: 29');
  });
});
