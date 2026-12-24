import { readFileSync } from 'fs';
import { join } from 'path';

// #693: the Profile rating-card Retry and the Register villages Retry
// started a refetch with no busy state — the button kept reading "Retry"
// and stayed fully tappable-looking while the request ran on a slow
// connection, so the tap looked ignored. While `isFetching`, both must
// read the existing loading label and be disabled; afterwards they return
// to enabled "Retry" (the error state still gates rendering).
const profile = readFileSync(join(__dirname, '..', 'app', 'profile.tsx'), 'utf8');
const register = readFileSync(join(__dirname, '..', 'app', 'register.tsx'), 'utf8');

describe('delivery Retry busy state (#693)', () => {
  it('Profile rating Retry is disabled + loading-labelled while refetching', () => {
    expect(profile).toContain(
      "label={profileQuery.isFetching ? t('loading') : t('retry')} icon=\"refresh\"\n                disabled={profileQuery.isFetching}",
    );
    expect(profile).toContain('void profileQuery.refetch()');
  });

  it('Register villages Retry is disabled + loading-labelled while refetching', () => {
    expect(register).toContain(
      "label={villagesQuery.isFetching ? t('loading') : t('retry')} icon=\"refresh\"\n            disabled={villagesQuery.isFetching}",
    );
    expect(register).toContain('void villagesQuery.refetch()');
  });
});
