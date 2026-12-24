/**
 * What the Shop details section on the profile screen should show (#406).
 *
 * Before this, profile.tsx discarded the useLiveShopProfile() result, so in
 * live mode a loading or failed profile fetch made the whole details card
 * (UPI ID, opening hours, licence) silently disappear — the owner could not
 * tell whether their details existed or the app was broken.
 *
 * - 'card':    a shop profile is available (cached live profile or demo shop).
 *              Wins over loading/error so a background refetch never hides it.
 * - 'loading': live, no profile yet, first fetch in flight.
 * - 'error':   live, no profile yet, fetch failed — offer retry.
 * - 'hidden':  nothing truthful to show (demo without a shop, or live with
 *              the query idle, e.g. logged out).
 */
export type ProfileDetailsState = 'card' | 'loading' | 'error' | 'hidden';

export interface ProfileDetailsInput {
  demoMode: boolean;
  hasShop: boolean;
  isLoading: boolean;
  isError: boolean;
}

export const profileDetailsState = ({
  demoMode, hasShop, isLoading, isError,
}: ProfileDetailsInput): ProfileDetailsState => {
  if (hasShop) return 'card';
  if (demoMode) return 'hidden';
  if (isError) return 'error';
  if (isLoading) return 'loading';
  return 'hidden';
};

/**
 * Warn above the cached details card when the latest live refetch failed
 * (#625): licence/UPI/phone/hours on screen may be old, and the owner can
 * edit/save from them, so they must not read as just confirmed. No shop
 * yet gets the full error state instead; demo never fetches; while the
 * first fetch is still loading there is no failed refetch to warn about.
 */
export const showStaleProfileNotice = ({
  demoMode, hasShop, isLoading, isError,
}: ProfileDetailsInput): boolean => !demoMode && hasShop && !isLoading && isError;

/**
 * Licence expiry as the owner reads it (#720): the stored value is the
 * Claim/Register input format (`YYYY-MM-DD`), which is easy to misread
 * as day/month-swapped and stays a bare ISO string under a Telugu label.
 * Format the calendar date for the language ("31 Mar 2027" / te-IN).
 * Parsed as a local calendar date, never a UTC instant, so the day
 * cannot shift by timezone. Missing expiry stays empty (line hidden);
 * an unparseable/impossible stored value is shown as-is — licence info
 * must never vanish or read "Invalid Date".
 */
export const licenceExpiryLabel = (
  value: string | null | undefined, lang: 'en' | 'te',
): string => {
  const text = (value ?? '').trim();
  if (!text) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return text;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return text;
  }
  try {
    return date.toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  } catch { return text; }
};
