/**
 * What the Profile farmer-rating card shows (#496). Before, the card was
 * rendered only when the live driver profile had loaded, so on slow 3G —
 * or after the fetch errored — it silently disappeared and the driver
 * could not tell loading from failed from "no ratings yet", with no retry.
 * Demo mode and logged-out have no live fetch, so the card stays hidden
 * rather than claiming to load. A known profile (even stale, after a
 * later refetch error) keeps showing its real rating state.
 */
export type ProfileRatingState = 'hidden' | 'loading' | 'error' | 'rating' | 'none';

export interface ProfileRatingInput {
  demo: boolean;
  loggedIn: boolean;
  profile: { rating?: number; ratingCount?: number } | undefined;
  isError: boolean;
}

export function profileRatingState({ demo, loggedIn, profile, isError }: ProfileRatingInput): ProfileRatingState {
  if (profile) {
    return profile.rating !== undefined && profile.ratingCount ? 'rating' : 'none';
  }
  if (demo || !loggedIn) return 'hidden';
  return isError ? 'error' : 'loading';
}
