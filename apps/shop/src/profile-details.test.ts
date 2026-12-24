import { licenceExpiryLabel, profileDetailsState, showStaleProfileNotice } from './profile-details';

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

describe('showStaleProfileNotice (#625)', () => {
  const stale = { demoMode: false, hasShop: true, isLoading: false, isError: true };

  it('warns when a cached profile is shown after a failed live refetch', () => {
    expect(showStaleProfileNotice(stale)).toBe(true);
  });

  it('does not warn in demo mode, while loading, after success, or with no profile', () => {
    expect(showStaleProfileNotice({ ...stale, demoMode: true })).toBe(false);
    expect(showStaleProfileNotice({ ...stale, isLoading: true })).toBe(false);
    expect(showStaleProfileNotice({ ...stale, isError: false })).toBe(false);
    expect(showStaleProfileNotice({ ...stale, hasShop: false })).toBe(false);
  });
});

describe('licenceExpiryLabel (#720)', () => {
  it('shows a stored ISO expiry as a readable English date, not YYYY-MM-DD', () => {
    expect(licenceExpiryLabel('2027-03-31', 'en')).toBe('31 Mar 2027');
    expect(licenceExpiryLabel('2027-03-04', 'en')).toBe('4 Mar 2027');
  });

  it('localises the month for Telugu instead of leaving a bare ISO string', () => {
    const te = licenceExpiryLabel('2027-03-31', 'te');
    expect(te).not.toBe('2027-03-31');
    expect(te).toContain('31');
    expect(te).toContain('2027');
  });

  it('never shifts the calendar day (no UTC-instant parsing)', () => {
    // Parsed as a local calendar date, so 1 Jan stays 1 Jan in any timezone.
    expect(licenceExpiryLabel('2027-01-01', 'en')).toBe('1 Jan 2027');
    expect(licenceExpiryLabel('2026-12-31', 'en')).toBe('31 Dec 2026');
  });

  it('returns empty for missing expiry so the line stays hidden', () => {
    expect(licenceExpiryLabel('', 'en')).toBe('');
    expect(licenceExpiryLabel(null, 'en')).toBe('');
    expect(licenceExpiryLabel(undefined, 'te')).toBe('');
  });

  it('shows an unparseable/impossible stored value as-is, never Invalid Date', () => {
    expect(licenceExpiryLabel('not-a-date', 'en')).toBe('not-a-date');
    expect(licenceExpiryLabel('2027-02-30', 'en')).toBe('2027-02-30');
  });
});
