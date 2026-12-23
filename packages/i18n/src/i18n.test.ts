import { en } from './en';
import { te } from './te';
import { disputeReasonText, rejectReasonCode, rejectReasonText, supportCopy, translate } from './index';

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

describe('supportCopy (#628)', () => {
  const unconfigured = { phone: null, officer: null, email: null };

  it('unconfigured reads as being set up in EN and TE, with no placeholder', () => {
    expect(supportCopy('en', unconfigured)).toBe(en.supportUnavailable);
    expect(supportCopy('te', unconfigured)).toBe(te.supportUnavailable);
    expect(supportCopy('en', { phone: '  ', officer: '', email: null })).toBe(en.supportUnavailable);
    expect(supportCopy('te', unconfigured)).not.toMatch(/\{\w+\}/);
  });

  it('partial config shows only the configured channel', () => {
    const emailOnly = supportCopy('en', { phone: null, officer: null, email: 'help@example.org' });
    expect(emailOnly).toContain('help@example.org');
    expect(emailOnly).not.toContain('Call or WhatsApp');
    expect(emailOnly).not.toContain('Grievance officer');
    const phoneOnly = supportCopy('te', { phone: '12345', officer: null, email: null });
    expect(phoneOnly).toContain('12345');
    expect(phoneOnly).not.toMatch(/\{\w+\}/);
  });

  it('full config keeps call, officer, email and reply copy in both locales', () => {
    const full = { phone: '12345', officer: 'A Person', email: 'help@example.org' };
    for (const lang of ['en', 'te'] as const) {
      const copy = supportCopy(lang, full);
      expect(copy).toContain('12345');
      expect(copy).toContain('A Person');
      expect(copy).toContain('help@example.org');
      expect(copy).not.toMatch(/\{\w+\}/);
    }
  });
});

describe('cancel reasons and complaint text (#710)', () => {
  it('a preset cancel reason reads in the reader\'s language', () => {
    expect(rejectReasonCode(te.rejectReasonDamaged)).toBe('damaged');
    expect(rejectReasonText('te', 'farmer_asked')).toBe(te.rejectReasonFarmerAsked);
    expect(rejectReasonText('en', 'payment_not_received')).toBe(en.rejectReasonNoPayment);
  });
  it('the complaint the server opens is translated, the farmer\'s own words are not', () => {
    expect(disputeReasonText('te', 'payment_not_checked')).toBe(te.disputePaymentNotChecked);
    expect(disputeReasonText('en', ' bags torn ')).toBe('bags torn');
    expect(disputeReasonText('en', undefined)).toBe('');
  });
});
