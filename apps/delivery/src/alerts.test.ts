import { registerPushIfAllowed } from './alerts';

function fakeNotifications(status: string, token = 'ExponentPushToken[abc]') {
  return {
    requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
    getPermissionsAsync: jest.fn(async () => ({ status })),
    scheduleNotificationAsync: jest.fn(async () => 'id'),
    setNotificationHandler: jest.fn(),
    getExpoPushTokenAsync: jest.fn(async () => ({ data: token })),
  };
}

describe('push token at launch', () => {
  it('sends the token when notifications were already allowed, without asking', async () => {
    const N = fakeNotifications('granted');
    const post = jest.fn(async () => undefined);
    await expect(registerPushIfAllowed({ notifications: N, post, demo: false, projectId: 'p1' })).resolves.toBe(true);
    expect(post).toHaveBeenCalledWith('ExponentPushToken[abc]');
    expect(N.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'p1' });
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('does nothing when permission was never given', async () => {
    const N = fakeNotifications('undetermined');
    const post = jest.fn(async () => undefined);
    await expect(registerPushIfAllowed({ notifications: N, post, demo: false })).resolves.toBe(false);
    expect(post).not.toHaveBeenCalled();
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('does nothing in demo mode or without the notifications module', async () => {
    const post = jest.fn(async () => undefined);
    await expect(registerPushIfAllowed({ notifications: fakeNotifications('granted'), post, demo: true })).resolves.toBe(false);
    await expect(registerPushIfAllowed({ notifications: null, post, demo: false })).resolves.toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  it('reports false when the server refuses the token', async () => {
    const post = jest.fn(async () => { throw new Error('500'); });
    await expect(registerPushIfAllowed({ notifications: fakeNotifications('granted'), post, demo: false })).resolves.toBe(false);
  });
});
