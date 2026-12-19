import { askLocation, locationAllowed, sendTripLocation, shouldShareLocation, type LocationModule } from './location';

function fakeLocation(status: string, coords = { latitude: 17.14, longitude: 79.62 }): LocationModule & {
  requestForegroundPermissionsAsync: jest.Mock; getForegroundPermissionsAsync: jest.Mock;
} {
  return {
    getForegroundPermissionsAsync: jest.fn(async () => ({ status })),
    requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
    getCurrentPositionAsync: jest.fn(async () => ({ coords })),
    Accuracy: { Balanced: 3 },
  };
}

describe('live driver location (#39)', () => {
  it('shares only on an assigned, active trip', () => {
    expect(shouldShareLocation({ state: 'out_for_delivery', driverName: 'Ravi' })).toBe(true);
    expect(shouldShareLocation({ state: 'paid', driverName: 'Ravi' })).toBe(true);
    expect(shouldShareLocation({ state: 'returning', driverName: 'Ravi' })).toBe(true);
    expect(shouldShareLocation({ state: 'awaiting_payment', driverName: 'Ravi' })).toBe(false);
    expect(shouldShareLocation({ state: 'delivered', driverName: 'Ravi' })).toBe(false);
    expect(shouldShareLocation({ state: 'out_for_delivery', driverName: undefined })).toBe(false);
  });

  it('checks permission without prompting, and prompts only when asked', async () => {
    const L = fakeLocation('undetermined');
    await expect(locationAllowed(L)).resolves.toBe(false);
    expect(L.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    await expect(askLocation(L)).resolves.toBe(true);
    expect(L.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
    await expect(locationAllowed(null)).resolves.toBe(false);
  });

  it('sends the current point for the trip', async () => {
    const post = jest.fn(async () => true);
    await expect(sendTripLocation('o1', fakeLocation('granted'), post)).resolves.toBe(true);
    expect(post).toHaveBeenCalledWith('o1', 17.14, 79.62);
  });

  it('sends nothing when the position is unreadable or the module is missing', async () => {
    const post = jest.fn(async () => true);
    await expect(sendTripLocation('o1', fakeLocation('granted', { latitude: NaN, longitude: 1 }), post)).resolves.toBe(false);
    await expect(sendTripLocation('o1', null, post)).resolves.toBe(false);
    expect(post).not.toHaveBeenCalled();
  });
});
