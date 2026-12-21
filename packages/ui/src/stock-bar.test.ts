import { readFileSync } from 'fs';
import { join } from 'path';

// Epic #249 / issue #333: StockBar must animate transform only (AGENTS.md),
// must not replay its fill from zero on every mount (virtualised shop stock
// rows remount on scroll), and qty 0 must read as an empty bar.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const stockBar = src.slice(src.indexOf('export function StockBar'), src.indexOf('export interface TabItem'));

describe('StockBar animation (packages/ui)', () => {
  it('animates scaleX, never width', () => {
    expect(stockBar).toContain('scaleX');
    expect(stockBar).toContain("transformOrigin: 'left'");
    expect(stockBar).not.toMatch(/width:\s*`/);
  });

  it('snaps on first mount, springs only on a real qty change', () => {
    expect(stockBar).toContain('prevPct');
    expect(stockBar).toMatch(/useSharedValue\(target\)/);
  });

  it('zero qty has no forced minimum fill', () => {
    expect(stockBar).toMatch(/qty > 0 \? Math\.max\(0\.03, pct\) : 0/);
  });
});
