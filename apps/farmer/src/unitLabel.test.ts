import { translate } from '@rythulink/i18n';
import { unitLabelKeys } from './unitLabel';

// #494: 22 of 92 catalogue products are packs (500g/1kg), but every farmer
// price/stock label said "per bag" / "bags in stock".
describe('unitLabelKeys (#494)', () => {
  it('pack products get pack wording in EN and TE', () => {
    const keys = unitLabelKeys('pack');
    expect(translate('en', keys.per)).toBe('per pack');
    expect(translate('en', keys.inStock, { count: 12 })).toBe('12 packs in stock');
    expect(translate('en', keys.lowStock, { count: 3 })).toBe('Only 3 packs left');
    expect(translate('en', keys.count, { count: 2 })).toBe('2 packs');
    expect(translate('en', keys.mrpOn)).toBe('MRP on pack');
    expect(translate('te', keys.per)).not.toContain('బస్తా');
    expect(translate('te', keys.inStock, { count: 12 })).toContain('12');
    expect(translate('te', keys.inStock, { count: 12 })).not.toContain('బస్తా');
  });

  it('bag products keep the existing bag wording', () => {
    const keys = unitLabelKeys('bag');
    expect(translate('en', keys.per)).toBe('per bag');
    expect(translate('en', keys.inStock, { count: 12 })).toBe('12 bags in stock');
    expect(translate('en', keys.lowStock, { count: 3 })).toBe('Only 3 bags left');
    expect(translate('en', keys.count, { count: 2 })).toBe('2 bags');
    expect(translate('en', keys.mrpOn)).toBe('MRP on bag');
  });

  it('unknown or missing unit falls back to bag wording (old cart lines)', () => {
    for (const unit of [undefined, null, '', 'bottle']) {
      expect(unitLabelKeys(unit).per).toBe('perBag');
      expect(unitLabelKeys(unit).inStock).toBe('inStock');
    }
  });
});
