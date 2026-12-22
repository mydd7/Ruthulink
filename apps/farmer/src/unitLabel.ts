import type { TranslationKey } from '@rythulink/i18n';

/**
 * Price/stock wording for a product's unit (#494). The catalogue has two
 * units — 70 bag products and 22 pack products (500g/1kg water-soluble,
 * micronutrient, biofertiliser packs) — but every farmer label said
 * "per bag" / "bags in stock", so a 500g pack read like a full bag.
 * Unknown/missing unit (e.g. an old cart line whose product is not in the
 * loaded catalogue) keeps the previous bag wording.
 */
export interface UnitLabelKeys {
  per: TranslationKey;
  inStock: TranslationKey;
  lowStock: TranslationKey;
  count: TranslationKey;
  mrpOn: TranslationKey;
}

export function unitLabelKeys(unit: string | null | undefined): UnitLabelKeys {
  if (unit === 'pack') {
    return { per: 'perPack', inStock: 'inStockPack', lowStock: 'lowStockPack', count: 'packs', mrpOn: 'mrpOnPack' };
  }
  return { per: 'perBag', inStock: 'inStock', lowStock: 'lowStock', count: 'bags', mrpOn: 'mrpOnBag' };
}
