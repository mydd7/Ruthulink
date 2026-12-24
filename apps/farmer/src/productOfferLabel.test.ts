import { readFileSync } from 'fs';
import { join } from 'path';
import { productOfferA11yLabel } from './productOfferLabel';

// Issue #681: product-page shop offers were pressable Cards with no
// accessibility label and the chosen shop shown only visually (border /
// tint / "Selected" badge), so a screen-reader farmer could not compare
// offers or tell which shop Add to cart would use.
const page = readFileSync(
  join(__dirname, '..', 'app', 'product', '[id].tsx'), 'utf8');
const offerCard = page.slice(
  page.indexOf('offers.map('),
  page.indexOf('<Row>', page.indexOf('offers.map(')),
);

describe('productOfferA11yLabel (#681)', () => {
  it('announces shop, place, price, stock and open state as one label', () => {
    expect(productOfferA11yLabel({
      name: 'Sri Sai Traders',
      place: 'Suryapet · 1.2 km away',
      priceLabel: '₹1,300 per bag',
      stockLabel: '40 bags in stock',
      openLabel: 'Open now',
    })).toBe(
      'Sri Sai Traders, Suryapet · 1.2 km away, ₹1,300 per bag, '
      + '40 bags in stock, Open now');
  });

  it('includes Selected for the chosen shop', () => {
    expect(productOfferA11yLabel({
      name: 'Sri Sai Traders',
      priceLabel: '₹1,300 per bag',
      stockLabel: 'Only 3 bags left',
      openLabel: 'Open now',
      selectedLabel: 'Selected',
    })).toBe(
      'Sri Sai Traders, Selected, ₹1,300 per bag, Only 3 bags left, Open now');
  });

  it('drops blank/unknown parts so no stray separators are read', () => {
    expect(productOfferA11yLabel({
      name: 'Sri Sai Traders',
      place: '  ',
      priceLabel: 'Price at shop',
      stockLabel: 'Out of stock',
      openLabel: 'Closed',
    })).toBe('Sri Sai Traders, Price at shop, Out of stock, Closed');
  });

  it('wires the label and selected state onto the offer card', () => {
    expect(offerCard).toContain('accessibilityLabel={productOfferA11yLabel({');
    expect(offerCard).toContain('selected={isChosen}');
    expect(offerCard).toContain("selectedLabel: isChosen ? t('selected') : undefined");
  });
});
