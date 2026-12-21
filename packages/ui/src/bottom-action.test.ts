import { readFileSync } from 'fs';
import { join } from 'path';

// #299: the bottom action label ('Log in to order' / 'Send order request')
// wrapped to two lines in the BottomActionBar slot. In the compact
// BottomActionBar slot the label stays one line (auto-fit with a floor);
// regular PrimaryButtons keep wrapping so long Telugu labels are not cut
// off (Claude review on #300). The action slot is wider than the total.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');

describe('bottom action label (#299)', () => {
  it('compact PrimaryButton label is one line with auto-fit floor, regular wraps', () => {
    const primary = src.slice(src.indexOf('export function PrimaryButton'), src.indexOf('export function SecondaryButton'));
    expect(primary).toContain('numberOfLines={compact ? 1 : undefined}');
    expect(primary).toContain('adjustsFontSizeToFit={compact}');
    expect(primary).toContain('minimumFontScale');
    expect(primary).not.toContain('numberOfLines={1}');
  });

  it('BottomActionBar gives the action more room than the total', () => {
    const bar = src.slice(src.indexOf('export function BottomActionBar'), src.indexOf('export function EmptyState'));
    const actionFlex = /flex: totalValue \? ([\d.]+) : 1/.exec(bar);
    expect(actionFlex).not.toBeNull();
    expect(Number(actionFlex![1])).toBeGreaterThanOrEqual(1.4);
  });
});
