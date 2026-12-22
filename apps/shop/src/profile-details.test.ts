import { profileDetailsState } from './profile-details';

const base = { demoMode: false, hasShop: false, isLoading: false, isError: false };

describe('profileDetailsState (#406)', () => {
  it('shows loading while the live profile fetch is in flight and no profile exists yet', () => {
    expect(profileDetailsState({ ...base, isLoading: true })).toBe('loading');
  });

  it('shows error with retry when the live profile fetch failed and no profile exists yet', () => {
    expect(profileDetailsState({ ...base, isError: true })).toBe('error');
  });

  it('keeps the details card when a cached profile exists, even on background refetch error', () => {
    expect(profileDetailsState({ ...base, hasShop: true, isError: true })).toBe('card');
    expect(profileDetailsState({ ...base, hasShop: true, isLoading: true })).toBe('card');
  });

  it('shows the card in demo mode (demo shop is always present)', () => {
    expect(profileDetailsState({ ...base, demoMode: true, hasShop: true })).toBe('card');
  });

  it('never shows loading/error in demo mode', () => {
    expect(profileDetailsState({ ...base, demoMode: true, isLoading: true })).toBe('hidden');
    expect(profileDetailsState({ ...base, demoMode: true, isError: true })).toBe('hidden');
  });

  it('hides the section when live, no profile, and the query is idle (e.g. logged out)', () => {
    expect(profileDetailsState(base)).toBe('hidden');
  });
});
