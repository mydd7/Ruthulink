import { isUpiId, upiAmount, upiPayUrl } from './upi';

describe('upi pay link (#138)', () => {
  it('builds a link with the shop id and exact amount', () => {
    expect(upiPayUrl({ upiId: 'ramu.agro@okaxis', payeeName: 'Ramu Agro & Seeds', amountPaise: 133050, note: 'RUTHU order 7F3A' }))
      .toBe('upi://pay?pa=ramu.agro%40okaxis&pn=Ramu%20Agro%20%26%20Seeds&am=1330.50&cu=INR&tn=RUTHU%20order%207F3A');
  });
  it('formats whole rupees with two decimals', () => {
    expect(upiAmount(50000)).toBe('500.00');
  });
  it('refuses a missing or malformed UPI id', () => {
    expect(isUpiId('')).toBe(false);
    expect(isUpiId('not an id')).toBe(false);
    expect(isUpiId('a@b&am=1')).toBe(false);
    expect(upiPayUrl({ upiId: undefined, payeeName: 'X', amountPaise: 100, note: '' })).toBeNull();
  });
  it('refuses a zero amount', () => {
    expect(upiPayUrl({ upiId: 'shop@upi', payeeName: 'X', amountPaise: 0, note: '' })).toBeNull();
  });
});
