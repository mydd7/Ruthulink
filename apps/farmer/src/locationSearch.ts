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
