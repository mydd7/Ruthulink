import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { useLangStore } from '@rythulink/i18n';
import { ClaimedShopCard } from './claimed-shop-card';

/**
 * #746 (slice of #724): an already-claimed shop card used to be a dead
 * end — no tap, no explanation, only "register new" below it, which
 * invites a duplicate. The card must explain what to do and offer the
 * support screen, in EN and TE.
 */
describe('ClaimedShopCard (#746 already-claimed next step)', () => {
  afterEach(() => useLangStore.setState({ lang: 'en' }));

  it('EN: shows shop, claimed state and a what-to-do hint; tap expands guidance + support', async () => {
    useLangStore.setState({ lang: 'en' });
    const onSupport = jest.fn();
    await render(
      <ThemeProvider accent="shop">
        <ClaimedShopCard name="Sri Sai Fertilisers" place="Main Road · Kodad" onSupport={onSupport} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Sri Sai Fertilisers')).toBeTruthy();
    expect(screen.getByText('Already claimed')).toBeTruthy();
    expect(screen.getByText(/Tap to see what to do/)).toBeTruthy();
    // Guidance stays collapsed until the owner asks for it.
    expect(screen.queryByText(/do not register a duplicate/)).toBeNull();

    await fireEvent.press(screen.getByLabelText(/Sri Sai Fertilisers.*Already claimed/));
    expect(screen.getByText(/do not register a duplicate/)).toBeTruthy();
    expect(screen.getByText(/contact support/i)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Support & grievance'));
    expect(onSupport).toHaveBeenCalledTimes(1);
  });

  it('TE: same next step in Telugu', async () => {
    useLangStore.setState({ lang: 'te' });
    const onSupport = jest.fn();
    await render(
      <ThemeProvider accent="shop">
        <ClaimedShopCard name="Sri Sai Fertilisers" place="Main Road · Kodad" onSupport={onSupport} />
      </ThemeProvider>,
    );
    expect(screen.getByText('ఇప్పటికే క్లెయిమ్ చేశారు')).toBeTruthy();
    expect(screen.getByText(/ఏం చేయాలో/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/Sri Sai Fertilisers.*ఇప్పటికే క్లెయిమ్ చేశారు/));
    expect(screen.getByText(/మళ్లీ కొత్తగా నమోదు చేయకండి/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('మద్దతు & ఫిర్యాదు'));
    expect(onSupport).toHaveBeenCalledTimes(1);
  });
});
