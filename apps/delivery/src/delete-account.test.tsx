import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@rythulink/ui';
import { DeleteAccountScreen } from './common-screens';

// The old screen deleted via the offline queue (syncAction -> 'queued' when
// the network failed) and still showed "deleted" + logged out, while the
// server account stayed live. These tests pin the farmer/shop rule: only
// the server's deleted:true counts (#458).
const mockApi = jest.fn();
const mockLogout = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ canGoBack: () => false, back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

jest.mock('@rythulink/api', () => {
  class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }
  return {
    ApiError,
    DEMO_MODE: false,
    SUPPORT: { phone: '', officer: '', email: '' },
    api: (...args: unknown[]) => mockApi(...args),
    useGoogleLink: () => ({
      linked: false, canUnlink: false, busy: false, error: null, notice: null,
      link: jest.fn(), unlink: jest.fn(), fail: jest.fn(),
    }),
    useSession: () => ({
      loggedIn: true, name: 'Demo Driver', phone: '', email: '', logout: mockLogout,
    }),
  };
});

// Pre-fix path: a queued (offline) delete. Kept mocked so this test fails
// against the old screen instead of crashing on the queue.
jest.mock('./lib', () => ({ syncAction: jest.fn(async () => 'queued') }));

const { ApiError } = jest.requireMock('@rythulink/api') as {
  ApiError: new (status: number, message: string) => Error;
};

async function renderAndDelete() {
  await render(
    <SafeAreaProvider initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, left: 0, right: 0, bottom: 34 },
    }}>
      <ThemeProvider accent="delivery">
        <DeleteAccountScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  fireEvent.press(screen.getByLabelText('Yes, delete my account'));
}

describe('delivery delete account (#458)', () => {
  beforeEach(() => {
    mockApi.mockReset();
    mockLogout.mockClear();
  });

  it('offline: says not deleted, stays logged in, never shows deleted', async () => {
    mockApi.mockRejectedValue(new Error('network down'));
    await renderAndDelete();
    await waitFor(() => expect(screen.getByText(/was not deleted/)).toBeTruthy());
    expect(screen.getByText(/No connection/)).toBeTruthy();
    expect(screen.queryByText('Your account has been deleted.')).toBeNull();
    expect(mockLogout).not.toHaveBeenCalled();
    expect(mockApi).toHaveBeenCalledWith('/me', { method: 'DELETE' });
  });

  it('409 live trip/order: shows the live-order block, stays logged in', async () => {
    mockApi.mockRejectedValue(new ApiError(409, 'Finish or cancel your live orders'));
    await renderAndDelete();
    await waitFor(() => expect(screen.getByText(/live order/)).toBeTruthy());
    expect(screen.queryByText('Your account has been deleted.')).toBeNull();
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it('server without deleted:true does not count as deleted', async () => {
    mockApi.mockResolvedValue({});
    await renderAndDelete();
    await waitFor(() => expect(screen.getByText(/was not deleted/)).toBeTruthy());
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it('deleted:true confirms and logs out', async () => {
    mockApi.mockResolvedValue({ deleted: true });
    await renderAndDelete();
    await waitFor(() => expect(screen.getByText('Your account has been deleted.')).toBeTruthy());
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
});
