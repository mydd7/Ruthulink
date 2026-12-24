/**
 * Claim-flow shop search (#361). The directory holds 272 shops; the list
 * pages through matches instead of silently capping at the first page, so
 * an owner past the cut does not conclude his shop is unlisted and register
 * a duplicate.
 */
export const CLAIM_PAGE_SIZE = 30;

export type ClaimShopRow = {
  name: string;
  mandal?: string | null;
  address?: string | null;
  claimed?: boolean;
};

// Telugu-script search (#752, slice of #724): directory name/mandal/address
// are English-only, so an owner typing కోదాడ or శ్రీ సాయి on a Telugu
// keyboard could never substring-match "Kodad" / "Sri Sai" and got the
// no-results notice, which invites registering a duplicate shop. Romanise
// the Telugu query word and match loosely by sound against each English
// word — the same approach the farmer location picker uses for places
// (#500, apps/farmer/src/locationSearch.ts). No Telugu spellings are
// stored or invented; an unlisted place still matches nothing.
const TELUGU_VOWELS: Record<string, string> = {
  'అ': 'a', 'ఆ': 'aa', 'ఇ': 'i', 'ఈ': 'ee', 'ఉ': 'u', 'ఊ': 'oo',
  'ఋ': 'ru', 'ఎ': 'e', 'ఏ': 'ae', 'ఐ': 'ai', 'ఒ': 'o', 'ఓ': 'oo', 'ఔ': 'au',
};
const TELUGU_CONSONANTS: Record<string, string> = {
  'క': 'ka', 'ఖ': 'kha', 'గ': 'ga', 'ఘ': 'gha', 'ఙ': 'nga',
  'చ': 'cha', 'ఛ': 'chha', 'జ': 'ja', 'ఝ': 'jha', 'ఞ': 'nya',
  'ట': 'ta', 'ఠ': 'tha', 'డ': 'da', 'ఢ': 'dha', 'ణ': 'na',
  'త': 'ta', 'థ': 'tha', 'ద': 'da', 'ధ': 'dha', 'న': 'na',
  'ప': 'pa', 'ఫ': 'pha', 'బ': 'ba', 'భ': 'bha', 'మ': 'ma',
  'య': 'ya', 'ర': 'ra', 'ఱ': 'rra', 'ల': 'la', 'ళ': 'la',
  'వ': 'va', 'శ': 'sha', 'ష': 'sha', 'స': 'sa', 'హ': 'ha',
};
const TELUGU_SIGNS: Record<string, string> = {
  'ా': 'aa', 'ి': 'i', 'ీ': 'ee', 'ు': 'u', 'ూ': 'oo', 'ృ': 'ru',
  'ె': 'e', 'ే': 'ae', 'ై': 'ai', 'ొ': 'o', 'ో': 'oo', 'ౌ': 'au',
};
const VIRAMA = '్';

/** Romanise Telugu script; other characters pass through unchanged. */
function romaniseTelugu(text: string): string {
  let out = '';
  const chars = [...text];
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    if (TELUGU_CONSONANTS[ch]) out += TELUGU_CONSONANTS[ch];
    else if (TELUGU_VOWELS[ch]) out += TELUGU_VOWELS[ch];
    else if (TELUGU_SIGNS[ch]) out = out.replace(/a$/, '') + TELUGU_SIGNS[ch];
    else if (ch === VIRAMA) out = out.replace(/a$/, '');
    // Anusvara is the homorganic nasal: n before velar/dental stops,
    // m before labials/liquids/sibilants and word-finally (as in #500).
    else if (ch === 'ం') {
      const next = chars[i + 1] ?? '';
      out += TELUGU_CONSONANTS[next] && !'పఫబభమవలశషసహ'.includes(next) ? 'n' : 'm';
    }
    else if (ch === 'ః') out += 'h';
    else if (ch === '‌' || ch === '‍') { /* joiners: ignore */ }
    else out += ch;
  }
  return out;
}

/**
 * Loose sound form (as in farmer #500): long vowels fold to short
 * (కోదాడ "koodaada" vs "Kodad"), aspirates fold (th→t), z→j
 * (హుజూర్‌నగర్ vs Huzurnagar), y→i, doubled letters collapse.
 */
function looseSoundForm(text: string): string {
  return text.toLowerCase().replace(/[^a-z]/g, '')
    // సాయి romanises "saayi": the y is just the glide into the diphthong,
    // so fold it away first or "Sai" ("si") never meets it.
    .replace(/y([aeiou])/g, '$1')
    .replace(/aa/g, 'a').replace(/ee/g, 'e').replace(/oo/g, 'o')
    .replace(/ae/g, 'e').replace(/ai/g, 'i').replace(/au/g, 'o')
    .replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/chh/g, 'ch')
    .replace(/jh/g, 'j').replace(/th/g, 't').replace(/dh/g, 'd')
    .replace(/ph/g, 'f').replace(/bh/g, 'b').replace(/sh/g, 's')
    .replace(/z/g, 'j').replace(/w/g, 'v').replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');
}

/** Consonant skeleton: సూర్యాపేట and Suryapet share "srypt". */
const skeleton = (loose: string) => loose.replace(/[aeiou]/g, '');

const hasTelugu = (text: string) => /[ఀ-౿]/.test(text);

/** One Telugu query word vs one English directory word, by sound. */
function teluguWordMatches(englishWord: string, teluguWord: string): boolean {
  const q = looseSoundForm(romaniseTelugu(teluguWord));
  const p = looseSoundForm(englishWord);
  // Length 2 still counts: సాయి folds to "si", same as English "Sai".
  // A single letter (క) folds to "ka" but the rules below need a shared
  // prefix of 2 or a 3-letter skeleton, so fragments match nothing.
  if (q.length < 2 || !p) return false;
  // Either direction: the romanised word often carries a trailing
  // inherent vowel the English spelling drops (kodada ⊃ kodad).
  if (p.includes(q) || q.includes(p)) return true;
  // Short name words romanise with a different final vowel than the
  // English spelling (శ్రీ "sre" vs "Sri"): accept when all but the last
  // letter agree. Longer words still need the skeleton rule below, so
  // this cannot turn one place into another.
  if (q.length <= 4 && p.length <= 4) {
    let common = 0;
    while (common < Math.min(q.length, p.length) && q[common] === p[common]) common += 1;
    if (common >= 2 && common >= Math.min(q.length, p.length) - 1) return true;
  }
  const qs = skeleton(q);
  const ps = skeleton(p);
  return qs.length >= 3 && ps.length >= 3 && (ps.includes(qs) || qs.includes(ps));
}

/**
 * Empty query = unclaimed shops only; a query searches name/mandal/address.
 * Every word must match somewhere across the three fields, any order (#504):
 * owners type name + place together ("Sai Kodad"), which no single field
 * contains, and a no-results screen invites a duplicate registration.
 * Punctuation in the query ("Sri Sai, Kodad") is ignored. A Telugu-script
 * word matches an English directory word by romanised sound (#752), so
 * mixed queries ("సాయి Kodad") work too.
 */
export function claimMatches<T extends ClaimShopRow>(shops: T[], query: string): T[] {
  // \p{M} keeps Telugu vowel signs/virama attached to their consonant;
  // without it శ్రీ splits into fragments that match nothing.
  const words = query.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  if (words.length === 0) return shops.filter((s) => !s.claimed);
  return shops.filter((s) => {
    const haystack = [s.name, s.mandal ?? '', s.address ?? ''].join(' ').toLowerCase();
    const englishWords = haystack.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    return words.every((w) => (hasTelugu(w)
      ? englishWords.some((e) => teluguWordMatches(e, w))
      : haystack.includes(w)));
  });
}

/** The visible slice for a "show more" limit, plus how many are still hidden. */
export function claimPage<T>(matches: T[], limit: number): { visible: T[]; remaining: number } {
  const visible = matches.slice(0, Math.max(0, limit));
  return { visible, remaining: Math.max(0, matches.length - visible.length) };
}
