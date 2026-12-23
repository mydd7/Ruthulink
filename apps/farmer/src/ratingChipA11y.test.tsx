import React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react-native';
import { Chip, ThemeProvider } from '@rythulink/ui';

// #663: on a delivered delivery order the shop-rating row and the
// driver-rating row both render chips labelled "1 ★" … "5 ★". Chip used
// the visible label as its accessibility label, so a screen-reader
// farmer heard ten identical controls and could not tell whether a tap
// rated the shop or the driver.
describe('rating chip accessibility labels (#663)', () => {
  it('announces the distinct label, not the visible star text', async () => {
    await render(
      <ThemeProvider accent="farmer">
        <Chip label="3 ★" accessibilityLabel="Rate the shop, 3 out of 5 stars" onPress={() => undefined} />
        <Chip label="3 ★" accessibilityLabel="Rate the driver, 3 out of 5 stars" onPress={() => undefined} />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Rate the shop, 3 out of 5 stars')).toBeTruthy();
    expect(screen.getByLabelText('Rate the driver, 3 out of 5 stars')).toBeTruthy();
    expect(screen.queryByLabelText('3 ★')).toBeNull();
  });

  it('order page passes shop- and driver-specific rating labels', () => {
    const page = readFileSync(
      path.join(__dirname, '..', 'app', 'order', '[id].tsx'), 'utf8');
    expect(page).toContain("t('rateShopStars', { count: n })");
    expect(page).toContain("t('rateDriverStars', { count: n })");
  });
});
