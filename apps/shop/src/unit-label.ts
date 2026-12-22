// Unit-aware stock labels (#498): 22 of 92 catalogue products are sold as
// packs, not bags, so the Stock screen must not tell the owner to enter a
// "price per bag" for a 500g pack. Unknown units fall back to the bag
// wording the app has always used rather than inventing a unit word.
import type { TranslationKey } from '@rythulink/i18n';

export const isPackUnit = (unit: string | undefined): boolean =>
  (unit ?? '').trim().toLowerCase() === 'pack';

export const priceLabelKey = (unit: string | undefined): TranslationKey =>
  isPackUnit(unit) ? 'pricePerPack' : 'pricePerBag';

export const inStockLabelKey = (unit: string | undefined): TranslationKey =>
  isPackUnit(unit) ? 'packsInStock' : 'inStock';

export const mrpOnUnitLabelKey = (unit: string | undefined): TranslationKey =>
  isPackUnit(unit) ? 'mrpOnPack' : 'mrpOnBag';
