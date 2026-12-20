import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { useLangStore } from '@rythulink/i18n';
import { ClaimSteps } from './claim-steps';

describe('ClaimSteps (#307 demo claim screen)', () => {
  afterEach(() => useLangStore.setState({ lang: 'en' }));

  it('shows the three real claim steps in English', async () => {
    useLangStore.setState({ lang: 'en' });
    await render(
      <ThemeProvider accent="shop">
        <ClaimSteps />
      </ThemeProvider>,
    );
    expect(screen.getByText(/Search your shop name or mandal/)).toBeTruthy();
    expect(screen.getByText(/licence, UPI ID and shop location/)).toBeTruthy();
    expect(screen.getByText(/approve\. Then farmers can order/)).toBeTruthy();
  });

  it('shows the three steps in Telugu', async () => {
    useLangStore.setState({ lang: 'te' });
    await render(
      <ThemeProvider accent="shop">
        <ClaimSteps />
      </ThemeProvider>,
    );
    expect(screen.getByText(/మీ దుకాణం పేరు లేదా మండలం వెతకండి/)).toBeTruthy();
    expect(screen.getByText(/లైసెన్స్, UPI ID/)).toBeTruthy();
    expect(screen.getByText(/రైతులు మీ దగ్గర ఆర్డర్/)).toBeTruthy();
  });
});
