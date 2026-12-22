import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #390: farmer Home search ignored the catalogue error state, so a
// failed load read as "No products match" instead of error + retry, and a
// genuine no-match had no clear-search escape (#372 missed Home).
// Source guard like screenCopy.test.ts: Home is a route component with
// router/session/query dependencies.
const home = readFileSync(join(__dirname, '..', 'app', 'home.tsx'), 'utf8');
const searchBranch = home.slice(home.indexOf('{searching ? ('), home.indexOf(') : (', home.indexOf('{searching ? (')));

describe('farmer home search states (#390)', () => {
  it('shows error + retry in the search branch when the catalogue fails', () => {
    expect(searchBranch).toContain('isError ? <ErrorState');
    expect(searchBranch).toContain('onRetry');
  });

  it('only shows no-match when not loading and not error', () => {
    expect(searchBranch).toContain('!isLoading && !isError && searchResults.length === 0');
  });

  it('genuine no-match offers clear search resetting the query', () => {
    expect(searchBranch).toContain("actionLabel={t('clearSearch')}");
    expect(searchBranch).toContain("onAction={() => setQuery('')}");
  });
});
