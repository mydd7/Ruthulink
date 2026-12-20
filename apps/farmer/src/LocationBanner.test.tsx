import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { LocationBanner } from './LocationBanner';

const mockPush = jest.fn();
const mockLocate = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('./useGps', () => ({
  useGps: () => ({ locating: false, gpsError: '', locate: mockLocate }),
}));
jest.mock('@rythulink/api', () => ({
  useSession: () => ({ latitude: null, longitude: null }),
}));

// #280: the banner must stay compact (actions side by side in one row)
// so nearby shops reach the farmer Home first screen, without losing
// the honest fallback caption or either action.
describe('LocationBanner', () => {
  beforeEach(() => { mockPush.mockClear(); mockLocate.mockClear(); });

  it('shows fallback honesty and both actions in one compact row', async () => {
    await render(
      <ThemeProvider accent="farmer">
        <LocationBanner />
      </ThemeProvider>,
    );
    expect(screen.getByText(
      'Shops are sorted from Suryapet town until you set your location.',
    )).toBeTruthy();
    expect(screen.getByTestId('location-banner-actions')).toBeTruthy();
    expect(screen.getByText('Use my location')).toBeTruthy();
    expect(screen.getByText('Pick your village')).toBeTruthy();
  });

  it('keeps GPS and village-pick behaviour', async () => {
    await render(
      <ThemeProvider accent="farmer">
        <LocationBanner />
      </ThemeProvider>,
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Use my location'));
    });
    expect(mockLocate).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Pick your village'));
    });
    expect(mockPush).toHaveBeenCalledWith('/location');
  });
});
