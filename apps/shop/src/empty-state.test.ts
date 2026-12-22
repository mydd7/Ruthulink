import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #372: shop stock no-match search/filter empty state must offer a
// way back (Clear search resetting search + filter), not a dead end.
const stock = readFileSync(join(__dirname, '..', 'app', 'stock.tsx'), 'utf8');

describe('shop empty-state recovery (#372)', () => {
  it('stock no-match offers Clear search resetting search and filter', () => {
    expect(stock).toContain("actionLabel: t('clearSearch')");
    expect(stock).toContain("setSearch(''); setFilter('all');");
    // No dead action when nothing is filtered.
    expect(stock).toContain("search !== '' || filter !== 'all'");
  });
});
