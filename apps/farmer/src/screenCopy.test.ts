import { readFileSync } from 'fs';
import { join } from 'path';

// Audit defect 12 (2026-12-20): duplicate/wrong screen copy.
// Source guards: these screens are route components with router/session
// dependencies, so assert the copy wiring directly like packages/ui does.
const profile = readFileSync(join(__dirname, '..', 'app', 'profile.tsx'), 'utf8');
const orders = readFileSync(join(__dirname, '..', 'app', 'orders.tsx'), 'utf8');

describe('farmer screen copy (audit defect 12)', () => {
  it('guest Profile says guestTitle once (card), not again in the header', () => {
    expect(profile.match(/t\('guestTitle'\)/g)).toHaveLength(1);
    expect(profile).toContain("guest ? t('profileTitle')");
  });

  it('Orders header does not carry home subtitle copy', () => {
    expect(orders).not.toContain("t('farmerHomeSub')");
    expect(orders).toContain("title={t('orderHistory')}");
  });
});

const productPage = readFileSync(join(__dirname, '..', 'app', 'product', '[id].tsx'), 'utf8');

describe('urea product page (#382)', () => {
  it('compare-prices section is hidden for availability-only products', () => {
    // Offers query is disabled for urea, so an unconditional section always
    // renders the no-shops empty state and contradicts availability-only.
    expect(productPage).toContain("{!product.availabilityOnly ? (\n        <>\n          <SectionHeader title={t('comparePrices')} />");
  });
});
