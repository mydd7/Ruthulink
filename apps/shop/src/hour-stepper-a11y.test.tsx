import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render, screen } from '@testing-library/react-native';
import { Stepper, ThemeProvider } from '@rythulink/ui';

// #601: opening-hours steppers announced "Decrease/Increase quantity" and
// the raw 0-24 hour, so Opens-at and Closes-at were indistinguishable to a
// screen reader and "20" was read instead of the visible "8:00 PM".
describe('opening-hours stepper labels (#601)', () => {
  it('announces the hour action and AM/PM value when labels are given', async () => {
    await render(
      <ThemeProvider accent="shop">
        <Stepper value={20} min={0} max={24} onChange={() => undefined}
          decreaseLabel="Closes at: Decrease hour"
          increaseLabel="Closes at: Increase hour"
          valueLabel="Closes at: 8:00 PM" />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Closes at: Decrease hour')).toBeTruthy();
    expect(screen.getByLabelText('Closes at: Increase hour')).toBeTruthy();
    expect(screen.getByLabelText('Closes at: 8:00 PM')).toBeTruthy();
    expect(screen.queryByLabelText('Decrease quantity')).toBeNull();
    expect(screen.queryByLabelText('20')).toBeNull();
  });

  it('quantity steppers keep the quantity labels by default', async () => {
    await render(
      <ThemeProvider accent="shop">
        <Stepper value={3} min={0} max={999} onChange={() => undefined} />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Decrease quantity')).toBeTruthy();
    expect(screen.getByLabelText('Increase quantity')).toBeTruthy();
    expect(screen.getByLabelText('3')).toBeTruthy();
  });

  it('Profile, Register and Claim wire hour labels into both steppers', () => {
    for (const file of ['profile.tsx', 'register.tsx', 'claim.tsx']) {
      const src = readFileSync(join(__dirname, '..', 'app', file), 'utf8');
      expect(src).toContain("t('decreaseHour')");
      expect(src).toContain("t('increaseHour')");
      expect(src).toContain('valueLabel=');
      // Both the opens-at and closes-at steppers, not just one.
      expect(src.match(/decreaseLabel=/g)).toHaveLength(2);
      expect(src.match(/increaseLabel=/g)).toHaveLength(2);
    }
  });
});
