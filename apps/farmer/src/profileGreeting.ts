/**
 * Name to greet the farmer by on Profile (#563).
 *
 * The stored name is one unstructured string (setup screen / Google
 * sign-in) and many Telugu names are entered surname-first, so no single
 * token can be guessed as the given name — the old last-token slice
 * greeted "Sathish Kodidela" as "Namaste, Kodidela" and the demo farmer
 * ("Demo Farmer 1") as "Namaste, 1". Use the full name as entered
 * (whitespace collapsed); null when there is no name to greet with, so
 * the header falls back to the plain profile title.
 */
export function profileGreetingName(
  name: string | null | undefined,
): string | null {
  const cleaned = (name ?? '').replace(/\s+/g, ' ').trim();
  return cleaned || null;
}
