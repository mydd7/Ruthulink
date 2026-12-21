import { readFileSync } from 'fs';
import { join } from 'path';

// Audit defect 12 (2026-12-20): duplicate/wrong screen copy.
// Source guards: these screens are route components with router/session
// dependencies, so assert the copy wiring directly like packages/ui does.
const profile = readFileSync(join(__dirname, '..', 'app', 'profile.tsx'), 'utf8');
const orders = readFileSync(join(__dirname, '..', 'app', 'orders.tsx'), 'utf8');
const shopPage = readFileSync(join(__dirname, '..', 'app', 'shop', '[id].tsx'), 'utf8');

describe('farmer screen copy (audit defect 12)', () => {
  it('guest Profile says guestTitle once (card), not again in the header', () => {
    expect(profile.match(/t\('guestTitle'\)/g)).toHaveLength(1);
    expect(profile).toContain("guest ? t('profileTitle')");
  });

  it('Orders header does not carry home subtitle copy', () => {
    expect(orders).not.toContain("t('farmerHomeSub')");
    expect(orders).toContain("title={t('orderHistory')}");
  });

  // #386: empty-stock shop page showed Call shop twice (sticky bottom bar
  // plus empty-state button) and All products routed to /home.
  it('shop page has one Call shop action and All products goes to /products', () => {
    expect(shopPage.match(/t\('callShop'\)/g)).toHaveLength(1);
    expect(shopPage).toContain("label={t('allProducts')}");
    expect(shopPage).toContain("router.push('/products')");
    expect(shopPage).not.toContain("router.push('/home')");
  });
});
