// Pure helpers for the location picker search (#345): a mistyped query
// must not silently blank the mandal/village list. No React/native
// imports so they are unit-testable.

/** Trim, collapse internal whitespace and lowercase a search query. */
export function normalisePlaceQuery(query: string): string {
  return query.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Places whose name contains the normalised query. An empty (or
 * whitespace-only) query returns every place, in the original order.
 * Name spacing is normalised too, so "  kodad " and "new  village"
 * style typing still matches.
 */
export function filterPlaces<T>(places: readonly T[], query: string, nameOf: (place: T) => string): T[] {
  const q = normalisePlaceQuery(query);
  if (!q) return [...places];
  return places.filter((place) => normalisePlaceQuery(nameOf(place)).includes(q));
}

/**
 * Mandals to render in the location picker (#392). Once a mandal is
 * selected and the farmer is not searching, collapse the list to just
 * that card so the village picker follows immediately instead of sitting
 * below all 23 mandal cards. Searching or explicitly expanding always
 * shows the full filtered list; no (or an unknown) selection shows all.
 */
export function visibleMandals<T extends { name: string }>(
  filtered: readonly T[],
  selectedName: string | null,
  query: string,
  expanded: boolean,
): T[] {
  if (expanded || normalisePlaceQuery(query) || !selectedName) return [...filtered];
  const selected = filtered.filter((m) => m.name === selectedName);
  return selected.length ? selected : [...filtered];
}
