import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider, ToggleRow } from '@rythulink/ui';

// #689: the Profile open/closed toggle silently ignored taps while its
// PATCH was in flight (#474 guard) but still looked fully tappable, so a
// second tap on a slow connection appeared dead. The switch must read as
// disabled (visually + to screen readers) while syncing.
describe('shop open/closed toggle busy state (#689)', () => {
  it('disabled switch reports disabled + checked and ignores presses', async () => {
    const onChange = jest.fn();
    await render(
      <ThemeProvider accent="shop">
        <ToggleRow label="Open for orders" value disabled onChange={onChange} />
      </ThemeProvider>,
    );
    const toggle = screen.getByLabelText('Open for orders');
    expect(toggle.props.accessibilityState).toMatchObject({ checked: true, disabled: true });
    fireEvent.press(toggle);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('enabled switch still toggles and is not disabled', async () => {
    const onChange = jest.fn();
    await render(
      <ThemeProvider accent="shop">
        <ToggleRow label="Open for orders" value={false} onChange={onChange} />
      </ThemeProvider>,
    );
    const toggle = screen.getByLabelText('Open for orders');
    expect(toggle.props.accessibilityState).toMatchObject({ checked: false, disabled: false });
    fireEvent.press(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('Profile disables the toggle while the open/closed sync is in flight', () => {
    const src = readFileSync(join(__dirname, '..', 'app', 'profile.tsx'), 'utf8');
    expect(src).toContain('disabled={openSyncing}');
    expect(src).toContain('setOpenSyncing(true)');
    expect(src).toContain('setOpenSyncing(false)');
  });
});
