import { en } from './en';
import { te } from './te';
import { rejectReasonCode, rejectReasonText, translate } from './index';

describe('i18n', () => {
  it('telugu covers every english key', () => {
    expect(Object.keys(te).sort()).toEqual(Object.keys(en).sort());
    for (const v of Object.values(te)) expect(v.length).toBeGreaterThan(0);
  });
  it('interpolates params', () => {
    expect(translate('en', 'inStock', { count: 5 })).toContain('5');
    expect(translate('te', 'inStock', { count: 5 })).toContain('5');
  });
});

describe('i18n placeholder parity', () => {
  it('every {param} in English exists in Telugu and vice versa', () => {
    const params = (v: string) => [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(params(te[key])).toEqual(params(en[key]));
    }
  });
});

describe('reject reasons (#139)', () => {
  it('shows preset codes in the reader\'s language', () => {
    expect(rejectReasonText('en', 'out_of_stock')).toBe(en.rejectReasonOutOfStock);
    expect(rejectReasonText('te', 'out_of_stock')).toBe(te.rejectReasonOutOfStock);
  });
  it('translates older orders that stored a preset label in either language', () => {
    expect(rejectReasonText('en', te.rejectReasonClosed)).toBe(en.rejectReasonClosed);
    expect(rejectReasonText('te', en.rejectReasonNotInTime)).toBe(te.rejectReasonNotInTime);
  });
  it('keeps free text as written', () => {
    expect(rejectReasonText('te', 'Truck broke down')).toBe('Truck broke down');
    expect(rejectReasonCode('Truck broke down')).toBeNull();
    expect(rejectReasonText('en', undefined)).toBe('');
  });
});
