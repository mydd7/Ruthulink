import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { useLangStore } from '@rythulink/i18n';
import { LanguageToggle } from './LanguageToggle';

// #736 (part of #722): guest-first farmer lands on Home, so the language
// choice must be visible there — not only on login/profile. A Telugu-first
// farmer must be able to switch from the first screen.
describe('LanguageToggle (farmer Home header)', () => {
  beforeEach(() => { useLangStore.setState({ lang: 'en' }); });
  afterEach(() => { useLangStore.setState({ lang: 'en' }); });

  it('shows both languages with the current one selected', async () => {
    await render(
      <ThemeProvider accent="farmer">
        <LanguageToggle />
      </ThemeProvider>,
    );
    expect(screen.getByText('EN')).toBeTruthy();
    expect(screen.getByText('తెలుగు')).toBeTruthy();
    expect(screen.getByLabelText('Choose your language: English')
      .props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText('Choose your language: తెలుగు (Telugu)')
      .props.accessibilityState.selected).toBe(false);
  });

  it('tapping తెలుగు switches the app language and tapping EN switches back', async () => {
    await render(
      <ThemeProvider accent="farmer">
        <LanguageToggle />
      </ThemeProvider>,
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Choose your language: తెలుగు (Telugu)'));
    });
    expect(useLangStore.getState().lang).toBe('te');
    // Labels re-render in Telugu; English stays findable in its own script.
    await act(async () => {
      fireEvent.press(screen.getByLabelText('మీ భాషను ఎంచుకోండి: English (ఇంగ్లీష్)'));
    });
    expect(useLangStore.getState().lang).toBe('en');
  });
});
