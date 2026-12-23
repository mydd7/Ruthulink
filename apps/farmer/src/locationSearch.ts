// Pure helpers for the location picker search (#345): a mistyped query
// must not silently blank the mandal/village list. No React/native
// imports so they are unit-testable.

/** Trim, collapse internal whitespace and lowercase a search query. */
export function normalisePlaceQuery(query: string): string {
  return query.trim().replace(/\s+/g, ' ').toLowerCase();
}

// Telugu-script search (#500): directory mandal/village names are
// English-only, so a farmer typing కోదాడ on a Telugu keyboard could
// never substring-match "Kodad" and got "No mandal matches" for his own
// mandal. Romanise the Telugu query and match loosely against the
// English name. No Telugu spellings are stored or invented — this is
// sound-based matching only, and a place that is not listed still
// matches nothing.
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
export function romaniseTelugu(text: string): string {
  let out = '';
  const chars = [...text];
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    if (TELUGU_CONSONANTS[ch]) out += TELUGU_CONSONANTS[ch];
    else if (TELUGU_VOWELS[ch]) out += TELUGU_VOWELS[ch];
    else if (TELUGU_SIGNS[ch]) out = out.replace(/a$/, '') + TELUGU_SIGNS[ch];
    else if (ch === VIRAMA) out = out.replace(/a$/, '');
    // Anusvara is the homorganic nasal: n before velar/dental stops
    // (తుంగతుర్తి "tungaturti"), m before labials/liquids/sibilants and
    // word-finally (చివెంల "chivemla", రామాపురం "ramapuram").
    else if (ch === 'ం') {
      const next = chars[i + 1] ?? '';
      out += TELUGU_CONSONANTS[next] && !'పఫబభమవలశషసహ'.includes(next) ? 'n' : 'm';
    }
    else if (ch === 'ః') out += 'h';
    else if (ch === '\u200c' || ch === '\u200d') { /* joiners: ignore */ }
    else out += ch;
  }
  return out;
}

/**
 * Loose sound form for comparing a romanised Telugu query with an
 * English place name: long vowels fold to short (కోదాడ "koodaada" and
 * "Kodad" differ only there and in the trailing inherent vowel),
 * aspirates fold (th→t), z→j (హుజూర్‌నగర్ vs Huzurnagar), y→i
 * (గరిడేపల్లి vs Garidepally), doubled letters collapse.
 */
function loosePlaceForm(text: string): string {
  return text.toLowerCase().replace(/[^a-z]/g, '')
    .replace(/aa/g, 'a').replace(/ee/g, 'e').replace(/oo/g, 'o')
    .replace(/ae/g, 'e').replace(/ai/g, 'i').replace(/au/g, 'o')
    .replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/chh/g, 'ch')
    .replace(/jh/g, 'j').replace(/th/g, 't').replace(/dh/g, 'd')
    .replace(/ph/g, 'f').replace(/bh/g, 'b').replace(/sh/g, 's')
    .replace(/z/g, 'j').replace(/w/g, 'v').replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');
}

/** Consonant skeleton: సూర్యాపేట and Suryapet share "srypt" even though
 *  their vowels romanise differently. */
const skeleton = (loose: string) => loose.replace(/[aeiou]/g, '');

function teluguQueryMatches(name: string, query: string): boolean {
  const q = loosePlaceForm(romaniseTelugu(query));
  const p = loosePlaceForm(name);
  if (q.length < 3 || !p) return false;
  // Either direction: the romanised query often carries a trailing
  // inherent vowel the English spelling drops (kodada ⊃ kodad).
  if (p.includes(q) || q.includes(p)) return true;
  const qs = skeleton(q);
  const ps = skeleton(p);
  return qs.length >= 3 && ps.length >= 3 && (ps.includes(qs) || qs.includes(ps));
}

const hasTelugu = (text: string) => /[ఀ-౿]/.test(text);

/**
 * Places whose name contains the normalised query. An empty (or
 * whitespace-only) query returns every place, in the original order.
 * Name spacing is normalised too, so "  kodad " and "new  village"
 * style typing still matches. A Telugu-script query (#500) matches by
 * romanised sound instead, since the names themselves are English-only.
 */
export function filterPlaces<T>(places: readonly T[], query: string, nameOf: (place: T) => string): T[] {
  const q = normalisePlaceQuery(query);
  if (!q) return [...places];
  if (hasTelugu(q)) return places.filter((place) => teluguQueryMatches(nameOf(place), q));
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
