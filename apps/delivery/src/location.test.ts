import { askLocation, handoverPoint, locationAllowed, sendTripLocation, shouldShareLocation, type LocationModule } from './location';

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

describe('handover point (#42)', () => {
  it('reads the point only when location is already allowed, never prompting', async () => {
    const off = fakeLocation('denied');
    await expect(handoverPoint(off)).resolves.toBeNull();
    expect(off.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(off.getCurrentPositionAsync).not.toHaveBeenCalled();
    await expect(handoverPoint(fakeLocation('granted'))).resolves.toEqual({ lat: 17.14, lng: 79.62 });
    await expect(handoverPoint(null)).resolves.toBeNull();
  });

  it('gives up on a slow fix and drops (0,0)', async () => {
    const slow = fakeLocation('granted');
    slow.getCurrentPositionAsync = jest.fn(() => new Promise(() => {}));
    await expect(handoverPoint(slow, 10)).resolves.toBeNull();
    await expect(handoverPoint(fakeLocation('granted', { latitude: 0, longitude: 0 }))).resolves.toBeNull();
  });
});
