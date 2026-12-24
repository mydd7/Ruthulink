import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { useLangStore } from '@rythulink/i18n';
import { FreeJoinNotice } from './free-join-notice';

/**
 * #738 (slice of #724): claim/register never told a shop owner the cost
 * or where the money goes. The banner must state Sathish's 2026-12-21
 * pitch — free to join right now (not free forever), no commission,
 * farmers pay the shop directly by UPI, RythuLink never holds the money,
 * the bill is the shop's — in both locales.
 */
describe('FreeJoinNotice (#738)', () => {
  afterEach(() => useLangStore.setState({ lang: 'en' }));

  it('states free-to-join, no commission and direct UPI in English', async () => {
    useLangStore.setState({ lang: 'en' });
    await render(
      <ThemeProvider accent="shop">
        <FreeJoinNotice />
      </ThemeProvider>,
    );
    expect(screen.getByText(/Free to join right now/)).toBeTruthy();
    expect(screen.getByText(/no commission/)).toBeTruthy();
    expect(screen.getByText(/pay your shop directly by UPI/)).toBeTruthy();
    expect(screen.getByText(/never holds your money/)).toBeTruthy();
    expect(screen.getByText(/bill is yours/)).toBeTruthy();
  });

  it('states the same pitch in Telugu', async () => {
    useLangStore.setState({ lang: 'te' });
    await render(
      <ThemeProvider accent="shop">
        <FreeJoinNotice />
      </ThemeProvider>,
    );
    expect(screen.getByText(/ప్రస్తుతం చేరడం ఉచితం/)).toBeTruthy();
    expect(screen.getByText(/కమిషన్ లేదు/)).toBeTruthy();
    expect(screen.getByText(/UPI ద్వారా నేరుగా మీ దుకాణానికే/)).toBeTruthy();
    expect(screen.getByText(/బిల్లు మీదే/)).toBeTruthy();
  });
});
