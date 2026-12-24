/**
 * Screen-reader label for one farmer location-picker mandal card (#695).
 * The card is a single tappable button picking that mandal, so it must
 * announce the mandal, its village count and — when it is the chosen
 * one — the selected state, which was previously shown only by a green
 * border + badge. Parts are the exact strings already rendered on the
 * card (existing EN/TE keys) — no new strings, nothing invented.
 * Empty parts are omitted so no blank segment is announced.
 */
export function mandalCardLabel(parts: {
  name: string;
  villagesLabel: string;
  selectedLabel?: string;
}): string {
  return [parts.name, parts.villagesLabel, parts.selectedLabel ?? '']
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' · ');
}
