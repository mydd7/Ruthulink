/**
 * What a grid product card's action button may offer.
 * Availability-only products (urea) are never orderable, so they must never
 * show ADD or a qty stepper — even when a priced offer exists or a stale
 * cart line survives. Their action only opens the product page.
 */
export function productCardAction(input: {
  availabilityOnly: boolean;
  hasPrice: boolean;
  cartQty: number;
}): { kind: 'add' | 'view'; qty: number } {
  if (input.availabilityOnly || !input.hasPrice) return { kind: 'view', qty: 0 };
  return { kind: 'add', qty: input.cartQty };
}
