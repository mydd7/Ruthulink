/**
 * One composed screen-reader label for a farmer shop card (#633): the
 * name alone (home rail) or no label at all (all-shops rows) hid the
 * place/distance meta and the orderable-status pill a sighted farmer
 * uses to choose a shop. Parts are existing EN/TE strings composed by
 * the caller; unknown status is passed as undefined and omitted —
 * never guessed. Empty/blank parts are dropped so the label never
 * reads stray separators.
 */
export function shopCardA11yLabel(parts: {
  name: string;
  meta?: string;
  statusLabel?: string;
  boughtHereLabel?: string;
}): string {
  return [parts.name, parts.meta, parts.statusLabel, parts.boughtHereLabel]
    .map((p) => p?.trim())
    .filter((p): p is string => Boolean(p))
    .join(', ');
}
