import { readFileSync } from 'fs';
import { join } from 'path';
import { en } from '../../i18n/src/en';
import { te } from '../../i18n/src/te';

// Epic #249 / #284: on the two-column product card (inner width ~152dp at
// 360px) the savings pill and the per-bag caption wrapped to two lines,
// breaking the phrase and misaligning price rows across the grid row.
// The copy stays short and both render on a single line.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');

describe('product card one-line labels (#284)', () => {
  it('savings copy is short enough for the pill in EN and TE', () => {
    expect(en.saveVsMrp).toBe('Save ₹{amount}');
    expect(te.saveVsMrp).toBe('₹{amount} ఆదా');
  });

  it('best-price caption is short enough beside per-bag in EN and TE', () => {
    expect(en.bestPrice).toBe('Best nearby');
    expect(te.bestPrice).toBe('దగ్గరలో ఉత్తమం');
  });

  it('SavingsBadge renders on one line', () => {
    const badge = src.slice(src.indexOf('export function SavingsBadge'));
    expect(badge.slice(0, badge.indexOf('\n}'))).toContain('singleLine');
  });

  it('ProductCard per-label renders on one line', () => {
    expect(src).toContain('<Caption numberOfLines={1}>{perLabel}</Caption>');
  });
});
