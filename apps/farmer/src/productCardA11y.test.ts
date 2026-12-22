import { productCardA11yLabel } from './productCardA11y';

/**
 * #575: the grid card announced only the product name to screen readers,
 * hiding the price / MRP / availability badge / cart quantity that sighted
 * farmers use to decide. The label must carry the same strings the card
 * already renders (EN or TE), nothing invented.
 */
describe('productCardA11yLabel (#575)', () => {
  it('announces name, price and caption', () => {
    expect(productCardA11yLabel({
      name: 'DAP 18:46:0 50kg', priceLabel: '₹1,350', perLabel: 'Best nearby',
      quantityLabel: 'Quantity', cartQty: 0,
    })).toBe('DAP 18:46:0 50kg, ₹1,350, Best nearby');
  });

  it('announces savings and the pickup-only badge when shown', () => {
    expect(productCardA11yLabel({
      name: 'Complex 20:20:0:13 50kg', priceLabel: '₹1,200', perLabel: 'Best nearby',
      savingsLabel: 'Save ₹150 vs MRP', badgeLabel: 'Pickup only',
      quantityLabel: 'Quantity', cartQty: 0,
    })).toBe('Complex 20:20:0:13 50kg, ₹1,200, Best nearby, Save ₹150 vs MRP, Pickup only');
  });

  it('announces availability-only (urea) and MRP-only cards honestly', () => {
    expect(productCardA11yLabel({
      name: 'Urea 46:0:0 45kg', priceLabel: 'MRP ₹266.50', perLabel: '45 kg',
      badgeLabel: 'Availability only', quantityLabel: 'Quantity', cartQty: 0,
    })).toBe('Urea 46:0:0 45kg, MRP ₹266.50, 45 kg, Availability only');
  });

  it('announces cart quantity only when the product is in the cart', () => {
    expect(productCardA11yLabel({
      name: 'DAP', priceLabel: 'Price at shop', quantityLabel: 'Quantity', cartQty: 3,
    })).toBe('DAP, Price at shop, Quantity: 3');
    expect(productCardA11yLabel({
      name: 'DAP', priceLabel: 'Price at shop', quantityLabel: 'Quantity', cartQty: 0,
    })).not.toContain('Quantity');
  });

  it('keeps Telugu strings as passed, in order', () => {
    expect(productCardA11yLabel({
      name: 'యూరియా 45 కిలోలు', priceLabel: 'MRP ₹266.50', perLabel: '45 కిలోలు',
      badgeLabel: 'నిల్వ సమాచారం', quantityLabel: 'పరిమాణం', cartQty: 0,
    })).toBe('యూరియా 45 కిలోలు, MRP ₹266.50, 45 కిలోలు, నిల్వ సమాచారం');
  });

  it('drops empty optional parts instead of announcing blanks', () => {
    expect(productCardA11yLabel({
      name: 'DAP', priceLabel: '₹1,350', perLabel: '', savingsLabel: undefined,
      badgeLabel: undefined, quantityLabel: 'Quantity', cartQty: 0,
    })).toBe('DAP, ₹1,350');
  });
});
