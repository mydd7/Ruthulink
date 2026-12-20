/**
 * Price text for the stock editor (#143). Keeps paise so a statutory MRP
 * like urea's ₹266.50 isn't rounded up past itself; whole rupees stay short.
 */
export function priceTextFromPaise(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) return '';
  const p = Math.round(paise);
  return p % 100 === 0 ? String(p / 100) : (p / 100).toFixed(2);
}

/** Digits and one dot, at most two decimals, as the owner types. */
export function cleanPriceInput(text: string): string {
  const digits = text.replace(/[^0-9.]/g, '');
  const [whole, ...rest] = digits.split('.');
  return rest.length === 0 ? whole! : `${whole}.${rest.join('').slice(0, 2)}`;
}

export function paiseFromPriceText(text: string): number {
  return Math.round((Number(text) || 0) * 100);
}
