// Order alerts for the farmer (#711).
//
// The shop accepts, and 60 minutes to pay start: that must reach a farmer in
// the field. Two ways, with the same words, written once on the server:
//  - push: when alerts are on, this phone's token goes to the server, so
//    alerts arrive with the app closed (needs docs/PUSH_SETUP.md);
//  - in the app: while an order is going on, the app reads the alerts list
//    and rings for new ones. This works before push is set up.
// expo-notifications / expo-haptics are lazy-required so web and tests never
// crash on import, and every failure here is swallowed: alerts are help, not
// something an order may depend on.
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { DEMO_MODE, api } from '@rythulink/api';
import type { Lang } from '@rythulink/i18n';
import { showToast } from '@rythulink/ui';

export const ALERT_CHANNEL = 'order_updates'; // the server names it too

interface TapResponse {
  notification: { request: { identifier: string; content: { data?: Record<string, unknown> | null } } };
}
export interface NotificationsModule {
  getPermissionsAsync: () => Promise<{ status: string }>;
  requestPermissionsAsync: () => Promise<{ status: string }>;
  scheduleNotificationAsync: (req: unknown) => Promise<string>;
  setNotificationHandler: (handler: unknown) => void;
  getExpoPushTokenAsync: (opts?: { projectId?: string }) => Promise<{ data: string }>;
  setNotificationChannelAsync?: (id: string, channel: unknown) => Promise<unknown>;
  addNotificationResponseReceivedListener?: (fn: (r: TapResponse) => void) => { remove: () => void };
  getLastNotificationResponseAsync?: () => Promise<TapResponse | null>;
}

function notifications(): NotificationsModule | null {
  if (Platform.OS === 'web') return null;
  try { return require('expo-notifications') as NotificationsModule; } catch { return null; }
}

let channelReady: Promise<unknown> | null = null;
/** Show alerts while the app is open, and create the Android channel that
 *  carries their sound. Called at launch; asks for nothing. */
export function setupAlerts(N: NotificationsModule | null = notifications()): void {
  if (channelReady || !N) return;
  try {
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true,
      }),
    });
    channelReady = Promise.resolve(N.setNotificationChannelAsync?.(ALERT_CHANNEL, {
      name: 'Order alerts', importance: 6 /* HIGH: shows on top */, sound: 'default',
      vibrationPattern: [0, 400, 200, 400],
    })).catch(() => undefined);
  } catch { /* not available here */ }
}

export interface AlertRegistration { token?: string; lang?: Lang; off?: boolean }
const post = (body: AlertRegistration) =>
  api('/me/push-token', { method: 'POST', body: JSON.stringify(body) });
const projectId = (): string | undefined =>
  (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;

export interface AlertDeps {
  N: NotificationsModule | null; send: (body: AlertRegistration) => Promise<unknown>; demo: boolean;
}
const live = (): AlertDeps => ({ N: notifications(), send: post, demo: DEMO_MODE });

/**
 * Tell the server which language to write in and, when alerts are on, which
 * phone to ring. Never asks for permission. Without Firebase the phone gives
 * no token; the language still goes, and the app rings by itself.
 * Returns what was registered.
 */
export async function registerAlerts(
  alertsOn: boolean, lang: Lang, deps: AlertDeps = live(),
): Promise<'push' | 'language' | 'none'> {
  if (deps.demo) return 'none';
  let token: string | undefined;
  if (alertsOn && deps.N) {
    try {
      if ((await deps.N.getPermissionsAsync()).status === 'granted') {
        await channelReady; // the channel must exist before the first push
        const id = projectId();
        token = (await deps.N.getExpoPushTokenAsync(id ? { projectId: id } : undefined)).data || undefined;
      }
    } catch { /* no Firebase yet, or no network */ }
  }
  try {
    await deps.send(token ? { token, lang } : { lang });
    return token ? 'push' : 'language';
  } catch { return 'none'; }
}

/** Ask for permission (only from a tap), then register. */
export async function turnOnAlerts(lang: Lang, deps: AlertDeps = live()): Promise<boolean> {
  try {
    if (!deps.N || (await deps.N.requestPermissionsAsync()).status !== 'granted') return false;
  } catch { return false; }
  await registerAlerts(true, lang, deps);
  return true;
}

/** Stop pushes to this account: alerts turned off, or logging out. Call it
 *  before the session is cleared. */
export async function stopPushes(send: AlertDeps['send'] = post): Promise<void> {
  if (DEMO_MODE) return;
  try { await send({ off: true }); } catch { /* offline: the next login moves the token */ }
}

export interface FarmerAlert { id: string; title: string; body: string; orderId: string; pushed: boolean }

export async function fetchAlerts(): Promise<FarmerAlert[]> {
  const rows = await api<unknown>('/me/alerts');
  if (!Array.isArray(rows)) return [];
  return (rows as Record<string, unknown>[])
    .map((r) => ({
      id: String(r?.id ?? ''), title: String(r?.title ?? ''), body: String(r?.body ?? ''),
      orderId: String(r?.order_id ?? ''), pushed: r?.pushed === true,
    }))
    .filter((a) => a.id && a.title);
}

// Alerts already seen on this phone since launch. null = nothing read yet,
// so the first list (old alerts) never rings.
let seen: Set<string> | null = null;
export function resetSeenAlerts(): void { seen = null; }

/** Alerts to ring now: new since the last read, not already pushed to this
 *  phone, and only the newest for each order. `rows` is newest first. */
export function alertsToRing(rows: FarmerAlert[]): FarmerAlert[] {
  const known = seen;
  seen = new Set([...(known ?? []), ...rows.map((r) => r.id)]);
  if (known === null) return [];
  const orders = new Set<string>();
  return rows.filter((r) => {
    if (known.has(r.id) || orders.has(r.orderId)) return false;
    orders.add(r.orderId);
    return !r.pushed;
  });
}

/** Ring if alerts are on and allowed; otherwise show the words on screen. */
export async function ring(
  alert: FarmerAlert, alertsOn: boolean, N: NotificationsModule | null = notifications(),
): Promise<'rang' | 'shown'> {
  try {
    const Haptics = require('expo-haptics') as {
      notificationAsync: (t: unknown) => Promise<void>; NotificationFeedbackType: { Success: unknown };
    };
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  } catch { /* no haptics here */ }
  try {
    if (alertsOn && N && (await N.getPermissionsAsync()).status === 'granted') {
      await N.scheduleNotificationAsync({
        content: { title: alert.title, body: alert.body, sound: true, data: { order_id: alert.orderId } },
        trigger: Platform.OS === 'android' ? { channelId: ALERT_CHANNEL } : null,
      });
      return 'rang';
    }
  } catch { /* fall through to the screen */ }
  showToast(alert.title, 'bell-ring-outline');
  return 'shown';
}

/** The order an alert is about, or null. Only a real order id is opened. */
export function orderIdFromTap(r: TapResponse | null | undefined): string | null {
  const id = r?.notification?.request?.content?.data?.order_id;
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id) ? id : null;
}

/** Open the order when the farmer taps an alert, also when the tap started
 *  the app. Each tap opens once. Returns an unsubscribe function. */
export function onAlertTap(open: (orderId: string) => void, N: NotificationsModule | null = notifications()): () => void {
  let handled = '';
  const go = (r: TapResponse | null) => {
    const id = orderIdFromTap(r);
    const key = r?.notification?.request?.identifier ?? '';
    if (!id || (key && key === handled)) return;
    handled = key;
    open(id);
  };
  try {
    void N?.getLastNotificationResponseAsync?.().then(go).catch(() => undefined);
    const sub = N?.addNotificationResponseReceivedListener?.(go);
    return () => { try { sub?.remove(); } catch { /* already gone */ } };
  } catch { return () => undefined; }
}
