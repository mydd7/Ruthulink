import type { TranslationKey } from '@rythulink/i18n';
import { claimShopA11yLabel } from './claim-shop-a11y';

// Echo keys so the test pins composition, not wording — wording itself
// is covered by EN/TE parity tests.
const t = (key: TranslationKey) => key;

describe('claimShopA11yLabel (#683)', () => {
  it('announces shop name, address, mandal and the claim action', () => {
    const label = claimShopA11yLabel(
      { name: 'Sri Sai Fertilisers', address: 'Main Road, Suryapet', mandal: 'Suryapet', claimed: false },
      t,
    );
    expect(label).toBe('Sri Sai Fertilisers, Main Road, Suryapet, Suryapet, thisIsMyShop');
  });

  it('announces already-claimed state instead of the claim action', () => {
    const label = claimShopA11yLabel(
      { name: 'Sri Sai Fertilisers', address: 'Main Road', mandal: 'Suryapet', claimed: true },
      t,
    );
    expect(label).toContain('alreadyClaimed');
    expect(label).not.toContain('thisIsMyShop');
  });

  it('skips empty address/mandal without dangling separators', () => {
    expect(claimShopA11yLabel({ name: 'Agro Centre', claimed: false }, t))
      .toBe('Agro Centre, thisIsMyShop');
    expect(claimShopA11yLabel(
      { name: 'Agro Centre', address: '  ', mandal: 'Kodad', claimed: false }, t,
    )).toBe('Agro Centre, Kodad, thisIsMyShop');
  });
});
