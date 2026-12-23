import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@rythulink/ui';
import { useLangStore } from '@rythulink/i18n';
import { useSession, type Order } from '@rythulink/api';
import {
  ALERT_CHANNEL, alertsToRing, onAlertTap, orderIdFromTap, registerAlerts, resetSeenAlerts, ring, turnOnAlerts,
  type FarmerAlert, type NotificationsModule,
} from './alerts';
import { AlertPrompt, AlertSwitch } from './AlertPrompt';
import { AlertsWatcher, hasLiveOrder } from './AlertsWatcher';
import { useFarmer } from './store';

const mockPush = jest.fn();
jest.mock('expo-router', () => { const router = { push: (p: string) => mockPush(p) }; return { useRouter: () => router }; });
const mockN = {
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getExpoPushTokenAsync: jest.fn(async (): Promise<{ data: string }> => { throw new Error('Default FirebaseApp is not initialized'); }),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn(async () => null),
};
jest.mock('expo-notifications', () => mockN);

const ID = '0a1b2c3d-1111-4222-8333-444455556666';
const alert = (id: string, over: Partial<FarmerAlert> = {}): FarmerAlert => ({
  id, title: `t-${id}`, body: 'b', orderId: ID, pushed: false, ...over,
});
const tap = (order_id: unknown, identifier = 'n1') => ({ notification: { request: { identifier, content: { data: { order_id } } } } });
const module = (over: Partial<NotificationsModule> = {}) => ({ ...mockN, ...over }) as unknown as NotificationsModule;

beforeEach(() => {
  jest.clearAllMocks(); resetSeenAlerts();
  useLangStore.setState({ lang: 'en' });
  useFarmer.setState({ alertsOn: false, alertPromptDismissed: false, orders: [] });
});

describe('registering this phone (#711)', () => {
  const token = module({ getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[x]' })) });

  it('sends the token with the chosen language', async () => {
    const send = jest.fn(async () => undefined);
    await expect(registerAlerts(true, 'te', { N: token, send, demo: false })).resolves.toBe('push');
    expect(send).toHaveBeenCalledWith({ token: 'ExponentPushToken[x]', lang: 'te' });
  });

  it('without the Firebase key it still turns on, and sends the language', async () => {
    const send = jest.fn(async () => undefined);
    await expect(turnOnAlerts('te', { N: module(), send, demo: false })).resolves.toBe(true);
    expect(send).toHaveBeenCalledWith({ lang: 'te' });
  });

  it('never asks for permission by itself', async () => {
    const send = jest.fn(async () => undefined);
    const N = module({ getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined' })) });
    await registerAlerts(true, 'en', { N, send, demo: false });
    await registerAlerts(false, 'en', { N, send, demo: false });
    expect(mockN.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith({ lang: 'en' });
  });

  it('a refusal, no module, no network or demo mode never throws', async () => {
    const send = jest.fn(async () => { throw new Error('offline'); });
    const no = module({ requestPermissionsAsync: jest.fn(async () => ({ status: 'denied' })) });
    await expect(turnOnAlerts('en', { N: no, send, demo: false })).resolves.toBe(false);
    await expect(turnOnAlerts('en', { N: null, send, demo: false })).resolves.toBe(false);
    await expect(registerAlerts(true, 'en', { N: token, send, demo: false })).resolves.toBe('none');
    send.mockClear();
    await expect(registerAlerts(true, 'en', { N: token, send, demo: true })).resolves.toBe('none');
    expect(send).not.toHaveBeenCalled();
  });
});

describe('ringing while the app is open (#711)', () => {
  it('old alerts never ring, new ones ring once', () => {
    expect(alertsToRing([alert('a')])).toEqual([]);
    expect(alertsToRing([alert('b'), alert('a')]).map((a) => a.id)).toEqual(['b']);
    expect(alertsToRing([alert('b'), alert('a')])).toEqual([]);
  });
  it('one ring per order, and none for what push already rang', () => {
    alertsToRing([]);
    const rows = [alert('c'), alert('b'), alert('d', { orderId: 'other', pushed: true })];
    expect(alertsToRing(rows).map((a) => a.id)).toEqual(['c']);
  });
  it('rings on the channel the app made, and opens the order when tapped', async () => {
    await expect(ring(alert('a'), true, module())).resolves.toBe('rang');
    expect(mockN.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
      content: expect.objectContaining({ title: 't-a', data: { order_id: ID } }),
    }));
    expect(ALERT_CHANNEL).toBe('order_updates'); // same name as backend/app/services.py
  });
  it('shows the words on screen when alerts are off or blocked', async () => {
    await expect(ring(alert('a'), false, module())).resolves.toBe('shown');
    const N = module({ getPermissionsAsync: jest.fn(async () => ({ status: 'denied' })) });
    await expect(ring(alert('a'), true, N)).resolves.toBe('shown');
    expect(mockN.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('tapping an alert (#711)', () => {
  it('reads alerts only while an order is going on', () => {
    expect(hasLiveOrder([{ state: 'delivered' }, { state: 'cancelled' }])).toBe(false);
    expect(hasLiveOrder([{ state: 'delivered' }, { state: 'requested' }])).toBe(true);
    expect(hasLiveOrder([{ state: 'cancelled', refundStatus: 'due' }])).toBe(true);
  });
  it('opens only a real order id', () => {
    expect(orderIdFromTap(tap(ID))).toBe(ID);
    for (const bad of [undefined, 5, '', '../profile', 'https://x.example', `${ID}/../..`]) {
      expect(orderIdFromTap(tap(bad))).toBeNull();
    }
    expect(orderIdFromTap(null)).toBeNull();
  });
  it('a tap that started the app opens the order once', async () => {
    let listener: (r: unknown) => void = () => undefined;
    const open = jest.fn();
    onAlertTap(open, module({
      getLastNotificationResponseAsync: jest.fn(async () => tap(ID)) as never,
      addNotificationResponseReceivedListener: ((fn: (r: unknown) => void) => { listener = fn; return { remove: jest.fn() }; }) as never,
    }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    listener(tap(ID)); // the same tap, reported twice
    expect(open).toHaveBeenCalledTimes(1);
    listener(tap(ID, 'n2'));
    expect(open).toHaveBeenCalledTimes(2);
  });
});

describe('alert screens and watcher (#711)', () => {
  const realFetch = globalThis.fetch;
  let posts: unknown[]; let rows: Record<string, unknown>[]; let client: QueryClient;
  beforeEach(() => {
    posts = []; rows = [];
    globalThis.fetch = jest.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') posts.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify(url.endsWith('/me/alerts') ? rows : { ok: true }), { status: 200 });
    }) as unknown as typeof fetch;
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  });
  afterEach(async () => { await screen.unmount(); client.clear(); globalThis.fetch = realFetch; useSession.setState({ loggedIn: false }); });
  const show = (ui: React.ReactElement) => render(
    <QueryClientProvider client={client}><ThemeProvider accent="farmer">{ui}</ThemeProvider></QueryClientProvider>);

  it('the prompt turns alerts on from a tap, then goes away', async () => {
    await show(<AlertPrompt />);
    expect(mockN.requestPermissionsAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Turn on alerts'));
    await waitFor(() => expect(useFarmer.getState().alertsOn).toBe(true));
    expect(screen.queryByText('Know when it is time to pay')).toBeNull();
  });
  it('"Not now" is remembered', async () => {
    await show(<AlertPrompt />);
    await fireEvent.press(screen.getByLabelText('Not now'));
    expect(useFarmer.getState()).toMatchObject({ alertPromptDismissed: true, alertsOn: false });
  });
  it('says so when the phone blocks alerts', async () => {
    mockN.requestPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    await show(<AlertPrompt />);
    await fireEvent.press(screen.getByLabelText('Turn on alerts'));
    await waitFor(() => expect(screen.getByText(/Alerts are blocked/)).toBeTruthy());
  });
  it('the Profile switch turns them off on the server too', async () => {
    useFarmer.setState({ alertsOn: true });
    await show(<AlertSwitch />);
    await fireEvent.press(screen.getByRole('switch'));
    await waitFor(() => expect(posts).toContainEqual({ off: true }));
    expect(useFarmer.getState().alertsOn).toBe(false);
  });

  it('rings for a new alert without push, and follows the language', async () => {
    useSession.setState({ loggedIn: true });
    useFarmer.setState({ alertsOn: true, orders: [{ id: ID, state: 'requested' } as Order] });
    rows = [{ id: 'old', title: 'Old', body: '', order_id: ID, pushed: false }];
    await show(<AlertsWatcher />);
    await waitFor(() => expect(client.getQueryData(['farmer-alerts'])).toHaveLength(1));
    expect(posts).toContainEqual({ lang: 'en' });
    rows = [{ id: 'new', title: 'Time to pay', body: 'Pay ₹900 by 5:40 PM.', order_id: ID, pushed: false }, ...rows];
    await act(async () => { await client.refetchQueries({ queryKey: ['farmer-alerts'] }); });
    expect(mockN.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    await act(async () => { useLangStore.setState({ lang: 'te' }); });
    await waitFor(() => expect(posts).toContainEqual({ lang: 'te' }));
  });
});
