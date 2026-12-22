import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { useLangStore } from '@rythulink/i18n';
import { ClaimPin } from './claim-pin';

describe('ClaimPin (#559 claim GPS pin can be redone)', () => {
  afterEach(() => useLangStore.setState({ lang: 'en' }));

  it('before pinning, offers to use the current location', async () => {
    const onPin = jest.fn();
    await render(
      <ThemeProvider accent="shop">
        <ClaimPin pinned={false} locating={false} onPin={onPin} />
      </ThemeProvider>,
    );
    expect(screen.queryByText(/Location pinned/)).toBeNull();
    await fireEvent.press(screen.getByText(/use my location/));
    expect(onPin).toHaveBeenCalledTimes(1);
  });

  it('after pinning, still offers Change location so a wrong pin is not stuck', async () => {
    const onPin = jest.fn();
    await render(
      <ThemeProvider accent="shop">
        <ClaimPin pinned locating={false} onPin={onPin} />
      </ThemeProvider>,
    );
    expect(screen.getByText(/Location pinned/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Change location'));
    expect(onPin).toHaveBeenCalledTimes(1);
  });

  it('while re-pinning, shows loading and cannot be tapped again', async () => {
    const onPin = jest.fn();
    await render(
      <ThemeProvider accent="shop">
        <ClaimPin pinned locating onPin={onPin} />
      </ThemeProvider>,
    );
    expect(screen.getByText(/Location pinned/)).toBeTruthy();
    await fireEvent.press(screen.getByText(/Loading/));
    expect(onPin).not.toHaveBeenCalled();
  });

  it('shows the pinned state and change action in Telugu', async () => {
    useLangStore.setState({ lang: 'te' });
    await render(
      <ThemeProvider accent="shop">
        <ClaimPin pinned locating={false} onPin={jest.fn()} />
      </ThemeProvider>,
    );
    expect(screen.getByText(/లొకేషన్ పిన్ అయింది/)).toBeTruthy();
    expect(screen.getByText('స్థానం మార్చండి')).toBeTruthy();
  });
});
