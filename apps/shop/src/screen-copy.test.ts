import { readFileSync } from 'fs';
import { join } from 'path';

// #595: shop-owner screens carried farmer promo copy ("Prices never above
// MRP. You pay the shop directly.") as the header subtitle, and Waiting
// repeated its state title in the header and the Banner below it.
const waiting = readFileSync(join(__dirname, '..', 'app', 'waiting.tsx'), 'utf8');
const common = readFileSync(join(__dirname, 'common-screens.tsx'), 'utf8');

describe('shop screen copy (#595)', () => {
  it('Waiting header is the shop app + shop subtitle, state title once in the Banner', () => {
    expect(waiting).not.toContain("t('promoSub')");
    expect(waiting).toContain("title={t('appShop')} subtitle={t('shopHomeSub')}");
    expect(waiting.match(/t\('waitingApproval'\)/g)).toHaveLength(1);
    expect(waiting.match(/t\('shopSuspended'\)/g)).toHaveLength(1);
    expect(waiting).toContain("title={suspended ? t('shopSuspended') : t('waitingApproval')}");
  });

  it('Privacy/Terms/Support headers use the shop subtitle, not farmer promo copy', () => {
    expect(common).not.toContain("t('promoSub')");
    expect(common.match(/subtitle=\{t\('shopHomeSub'\)\}/g)).toHaveLength(2);
  });
});
