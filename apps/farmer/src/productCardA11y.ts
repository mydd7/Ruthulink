/**
 * Screen-reader label for a grid product card (#575). The card used to
 * announce only the product name, hiding the price / MRP / savings /
 * availability-only or pickup-only badge / cart quantity that sighted
 * farmers see on the same card. Callers pass the exact strings already
 * rendered on the card (EN or TE), so parity holds by construction and
 * nothing is invented; empty parts are dropped.
 */
export function productCardA11yLabel(parts: {
  name: string;
  priceLabel: string;
  perLabel?: string;
  savingsLabel?: string;
  badgeLabel?: string;
  quantityLabel: string;
  cartQty: number;
}): string {
  return [
    parts.name,
    parts.priceLabel,
    parts.perLabel,
    parts.savingsLabel,
    parts.badgeLabel,
    parts.cartQty > 0 ? `${parts.quantityLabel}: ${parts.cartQty}` : undefined,
  ].filter((part): part is string => Boolean(part)).join(', ');
}
