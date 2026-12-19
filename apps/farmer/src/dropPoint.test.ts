import { dropPointFields, orderAddress, readDropPoint, validDropPoint } from './dropPoint';

const loc = (status: string, coords: { latitude: number; longitude: number } | null, fail = false) => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status })),
  getCurrentPositionAsync: jest.fn(async () => {
    if (fail || !coords) throw new Error('no fix');
    return { coords };
  }),
  getLastKnownPositionAsync: jest.fn(async () => (coords ? { coords } : null)),
  Accuracy: { High: 4 },
});

describe('delivery drop point (#40)', () => {
  it('accepts real points and rejects broken or 0,0 ones', () => {
    expect(validDropPoint({ lat: 17.14, lng: 79.62 })).toBe(true);
    expect(validDropPoint({ lat: 0, lng: 0 })).toBe(false);
    expect(validDropPoint({ lat: 91, lng: 1 })).toBe(false);
    expect(validDropPoint({ lat: NaN, lng: 1 })).toBe(false);
    expect(validDropPoint(null)).toBe(false);
  });

  it('joins the address and landmark and sends the pin only when set', () => {
    expect(orderAddress(' 4-12, Ward 3 ', ' near Hanuman temple ')).toBe('4-12, Ward 3 · near Hanuman temple');
    expect(orderAddress('4-12', '')).toBe('4-12');
    expect(dropPointFields({ lat: 17.1412345678, lng: 79.6212345678 })).toEqual({ drop_lat: 17.141235, drop_lng: 79.621235 });
    expect(dropPointFields(null)).toEqual({});
  });

  it('reads the location after permission, falling back to the last known point', async () => {
    await expect(readDropPoint(loc('granted', { latitude: 17.14, longitude: 79.62 }))).resolves.toEqual({ lat: 17.14, lng: 79.62 });
    await expect(readDropPoint(loc('granted', { latitude: 17.2, longitude: 79.6 }, true))).resolves.toEqual({ lat: 17.2, lng: 79.6 });
    await expect(readDropPoint(loc('denied', { latitude: 17.2, longitude: 79.6 }))).resolves.toBe('denied');
    await expect(readDropPoint(loc('granted', null))).resolves.toBeNull();
    await expect(readDropPoint(null)).resolves.toBeNull();
  });
});
