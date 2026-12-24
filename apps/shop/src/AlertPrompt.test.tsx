import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { AlertPrompt, shouldShowAlertPrompt } from './AlertPrompt';
import { useShop } from './store';

describe('shop alert prompt (#258)', () => {
  it('shows only while alerts are off and it has not been dismissed', () => {
    expect(shouldShowAlertPrompt(false, false)).toBe(true);
    expect(shouldShowAlertPrompt(true, false)).toBe(false);
    expect(shouldShowAlertPrompt(false, true)).toBe(false);
    expect(shouldShowAlertPrompt(true, true)).toBe(false);
  });

  it('starts hidden until the saved value loads, and survives logout', () => {
    expect(useShop.getState().alertPromptDismissed).toBe(true);
    useShop.getState().setAlertPromptDismissed(false);
    useShop.getState().reset();
    expect(useShop.getState().alertPromptDismissed).toBe(false);
  });

  it('turns on or dismisses from its two buttons', async () => {
    const onTurnOn = jest.fn();
    const onDismiss = jest.fn();
    await render(
      <ThemeProvider accent="shop">
        <AlertPrompt onTurnOn={onTurnOn} onDismiss={onDismiss} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Turn on the new-order sound')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Turn on sound'));
    await fireEvent.press(screen.getByLabelText('Not now'));
    expect(onTurnOn).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  // #697: while the permission + push-token flow is in flight the prompt
  // must not look tappable — a second "Turn on sound" tap re-fired the
  // whole flow and "Not now" could dismiss mid-flight.
  it('shows a loading label and disables both buttons while busy', async () => {
    const onTurnOn = jest.fn();
    const onDismiss = jest.fn();
    await render(
      <ThemeProvider accent="shop">
        <AlertPrompt busy onTurnOn={onTurnOn} onDismiss={onDismiss} />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Turn on sound')).toBeNull();
    await fireEvent.press(screen.getByText(/Loading/));
    await fireEvent.press(screen.getByText('Not now'));
    expect(onTurnOn).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('home guards turnOnAlerts single-flight and passes busy to the prompt', () => {
    const home = readFileSync(path.join(__dirname, '../app/home.tsx'), 'utf8');
    expect(home).toContain('alertsBusyRef');
    expect(home).toContain('busy={alertsBusy}');
  });
});
