import { shopStockCardLabel } from './shopStockCardLabel';

/**
 * #687: stock product cards on the farmer shop page are pressable and show
 * name / updated-at / stock badge / savings / price visually, but announced
 * no composed summary to screen readers. The label must carry the same
 * strings the card already renders (EN or TE), nothing invented.
 */
describe('shopStockCardLabel (#687)', () => {
  it('announces name, stock, price with per-unit, savings and updated-at', () => {
    expect(shopStockCardLabel({
      name: 'DAP 18:46:0 50kg',
      stockLabel: '20 bags in stock',
      priceLabel: '₹1,200',
      perLabel: 'per bag',
      savingsLabel: 'Save ₹150 vs MRP',
      updatedLabel: 'Updated 10:30 AM',
    })).toBe(
      'DAP 18:46:0 50kg, 20 bags in stock, ₹1,200, per bag, Save ₹150 vs MRP, Updated 10:30 AM',
    );
  });

  it('announces out-of-stock honestly, with no savings part', () => {
    expect(shopStockCardLabel({
      name: 'Urea 46:0:0 45kg',
      stockLabel: 'Out of stock',
      priceLabel: '₹266.50',
      perLabel: 'per bag',
      updatedLabel: 'Updated 9:00 AM',
    })).toBe('Urea 46:0:0 45kg, Out of stock, ₹266.50, per bag, Updated 9:00 AM');
  });

  it('announces price-at-shop when the shop has not set a price', () => {
    expect(shopStockCardLabel({
      name: 'Complex 20:20:0:13 50kg',
      stockLabel: '5 bags in stock',
      priceLabel: 'Price at shop',
      updatedLabel: 'Updated 11:15 AM',
    })).toBe('Complex 20:20:0:13 50kg, 5 bags in stock, Price at shop, Updated 11:15 AM');
  });

  it('keeps Telugu strings as passed, in order', () => {
    expect(shopStockCardLabel({
      name: 'డీఏపీ 50 కిలోలు',
      stockLabel: '20 బస్తాలు నిల్వ ఉన్నాయి',
      priceLabel: '₹1,200',
      perLabel: 'బస్తాకు',
      updatedLabel: 'నవీకరించబడింది 10:30 AM',
    })).toBe('డీఏపీ 50 కిలోలు, 20 బస్తాలు నిల్వ ఉన్నాయి, ₹1,200, బస్తాకు, నవీకరించబడింది 10:30 AM');
  });

  it('drops empty optional parts instead of announcing blanks', () => {
    expect(shopStockCardLabel({
      name: 'DAP',
      stockLabel: 'Out of stock',
      priceLabel: 'Price at shop',
      perLabel: '',
      savingsLabel: undefined,
      updatedLabel: '',
    })).toBe('DAP, Out of stock, Price at shop');
  });
});
