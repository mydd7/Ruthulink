import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #607: Home/Orders warn above cached orders when a refresh fails
// (#524), but History showed cached past orders + 7-day sales as if
// current after a failed pull-to-refresh / re-entry refetch.
const history = readFileSync(join(__dirname, '..', 'app', 'history.tsx'), 'utf8');

describe('shop History stale notice (#607)', () => {
  it('warns when a refresh failed but earlier orders are on screen', () => {
    expect(history).toContain('showStaleOrdersNotice');
    // Count is every loaded order on screen (newest page + older pages
    // already loaded), so a stale empty/past list is warned about too.
    expect(history).toContain('count: allOrders.length');
    expect(history).toContain("t('networkError')");
  });
});
