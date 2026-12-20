import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppHeader, ThemeProvider } from '@rythulink/ui';

// #254: the header's location chip is the one place to change location on
// Home, so it must be a labelled, pressable control.
describe('AppHeader location chip', () => {
  it('opens the location screen when pressed', async () => {
    const onPress = jest.fn();
    await render(
      <ThemeProvider accent="farmer">
        <AppHeader title="Namaste" eyebrow="Balemla, Suryapet"
          onEyebrowPress={onPress} eyebrowA11yLabel="Change location: Balemla, Suryapet" />
      </ThemeProvider>,
    );
    expect(screen.getByText('Balemla, Suryapet')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Change location: Balemla, Suryapet')); });
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('stays plain text when no action is given', async () => {
    await render(
      <ThemeProvider accent="farmer">
        <AppHeader title="Namaste" eyebrow="Your village" />
      </ThemeProvider>,
    );
    expect(screen.getByText('Your village')).toBeTruthy();
    expect(screen.queryByLabelText('Your village')).toBeNull();
  });
});
