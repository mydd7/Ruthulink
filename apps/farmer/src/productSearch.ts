import type { Product } from '@rythulink/api';

/**
 * Farmer product search (#315): match the way a farmer asks a shopkeeper.
 * Every word must match somewhere across brand / manufacturer / grade /
 * name / Telugu name, in any order ("coromandel dap", "dap gromor"), and
 * grades match however they are typed ("46 0 0", "46-0-0", "4600" all find
 * grade 46:0:0 — and only that grade, not 18:46:0).
 */
const compact = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');

export function productMatchesQuery(
  p: Pick<Product, 'brand' | 'manufacturer' | 'grade' | 'name' | 'nameTe'>,
  query: string,
): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;

  // A run of number-only words is one grade as spoken ("46 0 0" -> "4600"),
  // so it cannot half-match a different grade that shares the digits.
  const tokens: string[] = [];
  for (const w of words) {
    const digits = w.replace(/[:\-/]/g, '');
    const prev = tokens[tokens.length - 1];
    if (/^\d+$/.test(digits) && prev !== undefined && /^\d+$/.test(prev)) {
      tokens[tokens.length - 1] = prev + digits;
    } else {
      tokens.push(/^\d+$/.test(digits) ? digits : w);
    }
  }

  const fields = [p.brand ?? '', p.manufacturer ?? '', p.grade ?? '', p.name, p.nameTe]
    .map((f) => f.toLowerCase());
  const compactFields = fields.map(compact);

  return tokens.every((token) => {
    if (fields.some((f) => f.includes(token))) return true;
    const c = compact(token);
    return c.length >= 2 && compactFields.some((f) => f.includes(c));
  });
}
