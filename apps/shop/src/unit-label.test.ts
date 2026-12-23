import { inStockLabelKey, isPackUnit, mrpOnUnitLabelKey, priceLabelKey } from './unit-label';

describe('shop stock unit labels (#498)', () => {
  it('pack products get pack wording, not bag wording', () => {
    expect(priceLabelKey('pack')).toBe('pricePerPack');
    expect(inStockLabelKey('pack')).toBe('packsInStock');
    expect(mrpOnUnitLabelKey('pack')).toBe('mrpOnPack');
  });
  it('bag products keep the existing wording', () => {
    expect(priceLabelKey('bag')).toBe('pricePerBag');
    expect(inStockLabelKey('bag')).toBe('inStock');
    expect(mrpOnUnitLabelKey('bag')).toBe('mrpOnBag');
  });
  it('unit matching ignores case and surrounding space', () => {
    expect(isPackUnit(' Pack ')).toBe(true);
  });
  it('unknown or missing units fall back safely', () => {
    expect(priceLabelKey(undefined)).toBe('pricePerBag');
    expect(inStockLabelKey('')).toBe('inStock');
    expect(priceLabelKey('bottle')).toBe('pricePerBag');
  });
});
