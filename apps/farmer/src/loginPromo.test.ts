import { readFileSync } from 'fs';
import { join } from 'path';

// #309 (epic #249 / Design v4 #290, audit defect 15): the login promo
// banner looked tappable but did nothing. It is now the swipeable
// PromoCarousel carrying the three existing EN/TE promo slides.
const login = readFileSync(join(__dirname, '..', 'app', 'login.tsx'), 'utf8');

describe('farmer login promo (#309)', () => {
  it('uses PromoCarousel, not the static Banner', () => {
    expect(login).toContain('PromoCarousel');
    expect(login).not.toMatch(/<Banner\b/);
  });

  it('shows all three existing promo slides (no new copy)', () => {
    for (const key of ['promoTitle', 'promoSub', 'promo2Title', 'promo2Sub', 'promo3Title', 'promo3Sub']) {
      expect(login).toContain(`t('${key}')`);
    }
  });
});
