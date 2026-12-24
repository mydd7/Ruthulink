import type { Shop } from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/**
 * One screen-reader label for a claim search result card (#683), composed
 * only from strings already on the card (no new EN/TE strings): shop name,
 * address/mandal (the disambiguator between same-name shops), and the
 * claim state/action badge. Same pattern as order cards (#583).
 */
export function claimShopA11yLabel(
  shop: Pick<Shop, 'name' | 'address' | 'mandal' | 'claimed'>,
  t: Translate,
): string {
  const parts = [
    shop.name,
    shop.address ?? '',
    shop.mandal ?? '',
    t(shop.claimed ? 'alreadyClaimed' : 'thisIsMyShop'),
  ];
  return parts.map((p) => p.trim()).filter((p) => p.length > 0).join(', ');
}
