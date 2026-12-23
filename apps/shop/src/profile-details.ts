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
