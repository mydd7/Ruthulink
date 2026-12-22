/**
 * Card title without the trailing pack weight (#520).
 *
 * Catalogue names end in the pack size ("… 50kg" / "… 50 కిలోలు"), while the
 * bag visual and the caption under the price already state the same weight.
 * Repeating it in the two-line title pushed the distinguishing part of long
 * names (grade/manufacturer) into an ellipsis. Strip only an exact trailing
 * match for the product's weight; anything else is left untouched. The full
 * name remains the card's accessibility label.
 */
export function productCardName(name: string, weightKg: number): string {
  if (!(weightKg > 0)) return name;
  const weight = String(weightKg).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stripped = name.replace(new RegExp(`\\s+${weight}\\s*(?:kg|కిలోలు)$`, 'i'), '').trim();
  return stripped || name;
}
