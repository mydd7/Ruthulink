import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render, screen } from '@testing-library/react-native';
import { SecondaryButton, ThemeProvider } from '@rythulink/ui';

// #707: stale-data Retry buttons (Stock, Profile, Order detail) stayed
// enabled with a plain "Retry" label while their refetch was in flight,
// so owners got no feedback and could tap repeatedly on slow connections.
describe('shop stale-data Retry busy state (#707)', () => {
  it('a disabled loading SecondaryButton announces disabled to screen readers', async () => {
    await render(
      <ThemeProvider accent="shop">
        <SecondaryButton label="Loading…" icon="refresh" disabled onPress={() => undefined} />
      </ThemeProvider>,
    );
    const button = screen.getByRole('button', { name: 'Loading…' });
    expect(button.props.accessibilityState?.disabled).toBe(true);
  });

  it('Stock, Profile and Order detail wire isRefetching into their stale Retry', () => {
    const cases: Array<[string, string]> = [
      ['stock.tsx', 'query.isRefetching'],
      ['profile.tsx', 'profileQuery.isRefetching'],
      [join('order', '[id].tsx'), 'query.isRefetching'],
    ];
    for (const [file, refetching] of cases) {
      const src = readFileSync(join(__dirname, '..', 'app', file), 'utf8');
      expect(src).toContain(
        `label={${refetching} ? t('loading') : t('retry')}`,
      );
      expect(src).toContain(`disabled={${refetching}}`);
    }
  });
});
