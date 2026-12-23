/**
 * Screen-reader label for one farmer Orders card (#599). The card is a
 * single tappable button opening the order, so it must announce shop,
 * date, items, state, total and the track action as one label instead
 * of leaving screen-reader users with an unlabelled button. Parts are
 * the exact strings already rendered on the card (existing EN/TE keys,
 * Telugu item names in Telugu mode) — no new strings, nothing invented.
 * Empty parts are omitted so no blank segment is announced.
 */
export function orderCardLabel(parts: {
  shop: string;
  date: string;
  items: string;
  state: string;
  total: string;
  track: string;
}): string {
  return [parts.shop, parts.date, parts.items, parts.state, parts.total, parts.track]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' · ');
}
