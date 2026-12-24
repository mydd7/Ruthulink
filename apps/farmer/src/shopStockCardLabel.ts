/**
 * Screen-reader label for a stock product card on the farmer shop page
 * (#687). The pressable card showed name, updated-at, stock badge, savings
 * and price visually but announced no composed summary, unlike shop cards
 * (#633), grid product cards (#575) and product-page shop offers (#681).
 * Callers pass the exact strings already rendered on the card (EN or TE),
 * so parity holds by construction and nothing is invented; empty parts
 * are dropped.
 */
export function shopStockCardLabel(parts: {
  name: string;
  stockLabel: string;
  priceLabel: string;
  perLabel?: string;
  savingsLabel?: string;
  updatedLabel?: string;
}): string {
  return [
    parts.name,
    parts.stockLabel,
    parts.priceLabel,
    parts.perLabel,
    parts.savingsLabel,
    parts.updatedLabel,
  ].filter((part): part is string => Boolean(part)).join(', ');
}
