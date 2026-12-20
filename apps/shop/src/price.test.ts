import { cleanPriceInput, paiseFromPriceText, priceTextFromPaise } from './price';

describe('stock price text (#143)', () => {
  it('keeps paise and drops .00 on whole rupees', () => {
    expect(priceTextFromPaise(26650)).toBe('266.50');
    expect(priceTextFromPaise(135000)).toBe('1350');
    expect(priceTextFromPaise(null)).toBe('');
  });
  it('round-trips a paise price unchanged', () => {
    expect(paiseFromPriceText(priceTextFromPaise(26650))).toBe(26650);
    expect(paiseFromPriceText(priceTextFromPaise(12345))).toBe(12345);
  });
  it('limits typing to one dot and two decimals', () => {
    expect(cleanPriceInput('266.505')).toBe('266.50');
    expect(cleanPriceInput('2.6.6')).toBe('2.66');
    expect(cleanPriceInput('₹1,350')).toBe('1350');
  });
});
