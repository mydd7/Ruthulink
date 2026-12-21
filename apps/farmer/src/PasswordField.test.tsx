import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { TextField, ThemeProvider } from '@rythulink/ui';

// #355: password fields must offer a labelled show/hide toggle so a typo
// is checkable; plain fields must not grow one.
describe('TextField password visibility (#355)', () => {
  it('password starts hidden, toggle reveals then hides again', async () => {
    await render(
      <ThemeProvider accent="farmer">
        <TextField label="Password" value="secret1" onChangeText={() => {}}
          secureTextEntry autoCapitalize="none" testID="password" />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('password').props.secureTextEntry).toBe(true);
    await act(async () => { fireEvent.press(screen.getByLabelText('Show password')); });
    expect(screen.getByTestId('password').props.secureTextEntry).toBe(false);
    await act(async () => { fireEvent.press(screen.getByLabelText('Hide password')); });
    expect(screen.getByTestId('password').props.secureTextEntry).toBe(true);
  });

  it('plain fields have no visibility toggle', async () => {
    await render(
      <ThemeProvider accent="farmer">
        <TextField label="Your name" value="A" onChangeText={() => {}} testID="name" />
      </ThemeProvider>,
    );
    expect(screen.queryByLabelText('Show password')).toBeNull();
    expect(screen.queryByLabelText('Hide password')).toBeNull();
  });
});
