/**
 * Buy-again accessibility labels (#593): the card visually shows product
 * name, "From {shop}" and last price + quantity, but the pressables only
 * announced the product name (the button always in English). Compose the
 * label from exactly the strings already rendered — no new copy, so EN/TE
 * parity is inherited from the existing keys.
 */
export interface BuyAgainLabelParts {
  name: string;
  fromShop: string;
  priceLabel: string;
  countLabel: string;
}

/** Product name in the active language; Telugu falls back to English. */
export function buyAgainProductName(lang: string, name: string, nameTe?: string): string {
  return lang === 'te' ? (nameTe || name) : name;
}

const joinParts = (parts: string[]): string =>
  parts.map((p) => p.trim()).filter(Boolean).join(' · ');

export function buyAgainCardLabel(parts: BuyAgainLabelParts): string {
  return joinParts([parts.name, parts.fromShop, parts.priceLabel, parts.countLabel]);
}

export function buyAgainButtonLabel(
  parts: BuyAgainLabelParts & { buyAgain: string },
): string {
  const context = joinParts([parts.fromShop, parts.priceLabel, parts.countLabel]);
  return context ? `${parts.buyAgain}: ${parts.name} · ${context}` : `${parts.buyAgain}: ${parts.name}`;
}
