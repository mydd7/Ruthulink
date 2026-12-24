import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@rythulink/ui';
import Addresses from '../app/addresses';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockCanGoBack = true;

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => mockCanGoBack,
  }),
}));
jest.mock('@rythulink/api', () => ({
  DEMO_MODE: false,
  demoOrders: [],
  useSession: () => ({
    villageName: 'Test Village', mandal: 'Suryapet', locationSource: 'manual',
  }),
  SURYAPET_CENTRE: { lat: 17.14, lng: 79.62 },
  directoryShopsByDistance: () => [],
  useDirectory: Object.assign(() => ({ shops: [] }), {
    getState: () => ({ shops: [] }),
  }),
}));

const renderAddresses = () => render(
  <SafeAreaProvider initialMetrics={{
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top: 47, left: 0, right: 0, bottom: 34 },
  }}>
    <ThemeProvider accent="farmer">
      <Addresses />
    </ThemeProvider>
  </SafeAreaProvider>,
);

// #701: /addresses is not a tab route (tab bar hidden) and had no visible
// Back — only Save, the location card, and a Profile button that pushes a
// second Profile. On iPhone the farmer's only way back was edge-swipe.
// Same guarded go-back as Help (#605) / Location (#617).
describe('farmer Addresses Back (#701)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack = true;
  });

  it('offers a visible Back beside Save and goes back when history exists', async () => {
    await renderAddresses();
    expect(screen.getByLabelText('Save')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalledWith('/profile');
  });

  it('falls back to /profile when there is no history (never a dead tap)', async () => {
    mockCanGoBack = false;
    await renderAddresses();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/profile');
  });
});
