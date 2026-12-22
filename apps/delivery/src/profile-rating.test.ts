import { profileRatingState } from './profile-rating';

// #496: the Profile rating card must not silently disappear while the
// live driver profile is loading or after it errors with nothing known.
describe('profileRatingState (#496)', () => {
  const live = { demo: false, loggedIn: true };

  it('shows loading while the first live fetch is in flight', () => {
    expect(profileRatingState({ ...live, profile: undefined, isError: false })).toBe('loading');
  });

  it('shows error+retry when the fetch failed with no known profile', () => {
    expect(profileRatingState({ ...live, profile: undefined, isError: true })).toBe('error');
  });

  it('shows the rating line for a known rated profile', () => {
    expect(profileRatingState({ ...live, profile: { rating: 4.5, ratingCount: 2 }, isError: false }))
      .toBe('rating');
  });

  it('shows no-ratings for a known unrated profile, never an invented rating', () => {
    expect(profileRatingState({ ...live, profile: {}, isError: false })).toBe('none');
    expect(profileRatingState({ ...live, profile: { ratingCount: 0 }, isError: false })).toBe('none');
  });

  it('keeps a known profile visible after a later refetch error', () => {
    expect(profileRatingState({ ...live, profile: { rating: 5, ratingCount: 1 }, isError: true }))
      .toBe('rating');
    expect(profileRatingState({ ...live, profile: {}, isError: true })).toBe('none');
  });

  it('stays hidden in demo mode and when logged out (no false loading claim)', () => {
    expect(profileRatingState({ demo: true, loggedIn: true, profile: undefined, isError: false }))
      .toBe('hidden');
    expect(profileRatingState({ demo: false, loggedIn: false, profile: undefined, isError: false }))
      .toBe('hidden');
  });
});
