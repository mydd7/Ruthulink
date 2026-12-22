/**
 * Card title without the trailing pack weight (#520).
 *
 * Catalogue names end in the pack size ("… 50kg" / "… 50 కిలోలు"), while the
 * bag visual and the caption under the price already state the same weight.
 * Repeating it in the two-line title pushed the distinguishing part of long
 * names (grade/manufacturer) into an ellipsis. Strip only an exact trailing
 * match for the product's weight; anything else is left untouched. The full
 * name remains the card's accessibility label.
 *
 * Pack forms (#581): sub-kg packs are named in grams ("… 500g" /
 * "… 500 గ్రా", weightKg 0.5) and Telugu 1kg packs use the singular
 * "1 కిలో", so those exact forms strip too. Volume suffixes ("1L" /
 * "1 లీ") stay: the card states weight, not volume, so stripping them
 * would lose the pack size.
 */
export function productCardName(name: string, weightKg: number): string {
  if (!(weightKg > 0)) return name;
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const kg = escape(String(weightKg));
  let stripped = name
    .replace(new RegExp(`\\s+${kg}\\s*(?:kg|కిలోలు|కిలో)$`, 'i'), '')
    .trim();
  if (stripped === name) {
    const grams = weightKg * 1000;
    if (Number.isInteger(grams)) {
      stripped = name
        .replace(new RegExp(`\\s+${grams}\\s*(?:g|గ్రా)$`, 'i'), '')
        .trim();
    }
  }
  return stripped || name;
}
