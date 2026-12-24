// #665: denying camera + photo-library permission on the licence-document
// (Claim/Register) or bill-photo (paid order) upload used to return the
// same `null` as a deliberate cancel, and every caller did
// `if (!picked) return;` — the tap looked dead and the owner never learned
// the document/bill was not attached. pickPhoto must distinguish
// picked / cancelled (stay quiet) / failed (screen shows a notice).
const mockCameraPerm = jest.fn();
const mockLibraryPerm = jest.fn();
const mockLaunchCamera = jest.fn();
const mockLaunchLibrary = jest.fn();

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: (...args: unknown[]) => mockCameraPerm(...args),
  requestMediaLibraryPermissionsAsync: (...args: unknown[]) => mockLibraryPerm(...args),
  launchCameraAsync: (...args: unknown[]) => mockLaunchCamera(...args),
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunchLibrary(...args),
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
    api: jest.fn(),
    apiOrQueue: jest.fn(),
    demoShops: [{ id: 's1', name: 'Demo Shop' }],
    inferMimeType: () => 'image/jpeg',
    queueAction: jest.fn(),
    rupees: (paise: number) => String(paise / 100),
    uploadFile: jest.fn(),
  };
});

import { pickPhoto } from './lib';

const granted = { status: 'granted' };
const denied = { status: 'denied' };
const asset = { canceled: false, assets: [{ uri: 'file:///tmp/licence.jpg', fileName: 'licence.jpg', mimeType: 'image/jpeg' }] };

beforeEach(() => {
  jest.clearAllMocks();
});

describe('pickPhoto (#665)', () => {
  it('camera and gallery permission both denied is a failure, not a silent cancel', async () => {
    mockCameraPerm.mockResolvedValue(denied);
    mockLibraryPerm.mockResolvedValue(denied);
    await expect(pickPhoto()).resolves.toEqual({ kind: 'failed' });
  });

  it('picker throwing is a failure the screen can announce', async () => {
    mockCameraPerm.mockRejectedValue(new Error('no camera'));
    mockLibraryPerm.mockRejectedValue(new Error('no library'));
    await expect(pickPhoto()).resolves.toEqual({ kind: 'failed' });
  });

  it('cancelling the camera stays a quiet cancel (no gallery fallback, no error)', async () => {
    mockCameraPerm.mockResolvedValue(granted);
    mockLaunchCamera.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickPhoto()).resolves.toEqual({ kind: 'cancelled' });
    expect(mockLibraryPerm).not.toHaveBeenCalled();
  });

  it('camera denied falls back to the gallery and returns the picked photo', async () => {
    mockCameraPerm.mockResolvedValue(denied);
    mockLibraryPerm.mockResolvedValue(granted);
    mockLaunchLibrary.mockResolvedValue(asset);
    await expect(pickPhoto()).resolves.toEqual({
      kind: 'picked',
      photo: { uri: 'file:///tmp/licence.jpg', name: 'licence.jpg', mimeType: 'image/jpeg' },
    });
  });

  it('cancelling the gallery after camera denial is a quiet cancel', async () => {
    mockCameraPerm.mockResolvedValue(denied);
    mockLibraryPerm.mockResolvedValue(granted);
    mockLaunchLibrary.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickPhoto()).resolves.toEqual({ kind: 'cancelled' });
  });
});
