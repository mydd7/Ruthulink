import { buyAgainButtonLabel, buyAgainCardLabel, buyAgainProductName } from './buyAgainLabel';

describe('buy-again accessibility labels (#593)', () => {
  it('card label announces name, shop, last price and quantity', () => {
    expect(buyAgainCardLabel({
      name: 'DAP 50kg', fromShop: 'From Demo Kisan Agro Centre',
      priceLabel: '₹1,340', countLabel: '1 bag',
    })).toBe('DAP 50kg · From Demo Kisan Agro Centre · ₹1,340 · 1 bag');
  });

  it('button label announces the action plus the same context', () => {
    expect(buyAgainButtonLabel({
      buyAgain: 'Buy again', name: 'DAP 50kg',
      fromShop: 'From Demo Kisan Agro Centre', priceLabel: '₹1,340', countLabel: '1 bag',
    })).toBe('Buy again: DAP 50kg · From Demo Kisan Agro Centre · ₹1,340 · 1 bag');
  });

  it('Telugu mode uses the Telugu product name, with English fallback', () => {
    expect(buyAgainProductName('te', 'DAP 50kg', 'డీఏపీ 50 కిలో')).toBe('డీఏపీ 50 కిలో');
    expect(buyAgainProductName('te', 'DAP 50kg', '')).toBe('DAP 50kg');
    expect(buyAgainProductName('en', 'DAP 50kg', 'డీఏపీ 50 కిలో')).toBe('DAP 50kg');
    expect(buyAgainButtonLabel({
      buyAgain: 'మళ్ళీ కొనండి', name: buyAgainProductName('te', 'DAP 50kg', 'డీఏపీ 50 కిలో'),
      fromShop: 'Demo Kisan Agro Centre నుండి', priceLabel: '₹1,340', countLabel: '1 బస్తా',
    })).toContain('మళ్ళీ కొనండి: డీఏపీ 50 కిలో');
  });

  it('empty parts are omitted, never announced as blank segments', () => {
    expect(buyAgainCardLabel({
      name: 'DAP 50kg', fromShop: '', priceLabel: '₹1,340', countLabel: '',
    })).toBe('DAP 50kg · ₹1,340');
  });
});
