/**
 * Farmer shop-list search (#319). The old single-substring filter failed
 * when a farmer typed the village before the shop name, added extra
 * spaces, or omitted punctuation ("ms" for "M/s ..."). Every query word
 * must match somewhere across name/village/mandal, in any order;
 * punctuation is treated as a word break on both sides.
 */
export interface SearchableShop {
  name: string;
  village: string;
  mandal: string;
}

const words = (text: string): string[] =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);

export function shopMatchesQuery(shop: SearchableShop, query: string): boolean {
  const queryWords = words(query);
  if (queryWords.length === 0) return true;
  const haystack = words(`${shop.name} ${shop.village} ${shop.mandal}`).join(' ');
  // "m/s" normalises to the two words "m s" while a farmer typing "ms"
  // means the same; also match against the space-free form so joined
  // words still find their shop.
  const joined = haystack.replace(/ /g, '');
  return queryWords.every((w) => haystack.includes(w) || joined.includes(w));
}
