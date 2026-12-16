import {
  api, apiOrQueue, DEMO_MODE, demoShops, queueAction, rupees,
  type OrderState,
} from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';

export const MY_SHOP = demoShops.find((s) => s.id === 's1') ?? demoShops[0]!;
export const DEMO_PHONE = '9000000000';

export const money = (paise: number) => `₹${rupees(paise)}`;

export const stateKey: Record<OrderState, TranslationKey> = {
  requested: 'state_requested',
  accepted: 'state_accepted',
  awaiting_driver: 'state_awaiting_driver',
  awaiting_payment: 'state_awaiting_payment',
  paid: 'state_paid',
  ready: 'state_ready',
  collected: 'state_collected',
  out_for_delivery: 'state_out_for_delivery',
  delivered: 'state_delivered',
  rejected: 'state_rejected',
  cancelled: 'state_cancelled',
  expired: 'state_expired',
  disputed: 'state_disputed',
};

export function stateTone(state: OrderState): 'ok' | 'warn' | 'danger' | 'neutral' {
  if (state === 'rejected' || state === 'cancelled' || state === 'expired' || state === 'disputed') return 'danger';
  if (state === 'requested' || state === 'awaiting_driver' || state === 'awaiting_payment') return 'warn';
  if (state === 'paid' || state === 'ready' || state === 'collected' || state === 'delivered') return 'ok';
  return 'neutral';
}

/**
 * Fire-and-forget sync to the real API. In demo mode this is a no-op (local
 * state is the source of truth). Offline, the action is queued for retry.
 * Never throws, so screens never crash offline. Returns true if queued.
 */
export async function syncAction(
  path: string,
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE' = 'POST',
  body?: unknown,
): Promise<boolean> {
  if (DEMO_MODE) return false;
  try {
    if (method === 'POST') {
      const res = await apiOrQueue(path, body);
      return res.queued;
    }
    await api(path, { method, body: body ? JSON.stringify(body) : undefined });
    return false;
  } catch {
    try { queueAction({ path, method, body }); return true; } catch { return false; }
  }
}

interface ImagePickerModule {
  requestCameraPermissionsAsync: () => Promise<{ status: string }>;
  requestMediaLibraryPermissionsAsync: () => Promise<{ status: string }>;
  launchCameraAsync: (opts: { quality: number }) => Promise<{ canceled: boolean; assets?: { uri: string; fileName?: string | null }[] }>;
  launchImageLibraryAsync: (opts: { quality: number }) => Promise<{ canceled: boolean; assets?: { uri: string; fileName?: string | null }[] }>;
}

/**
 * Photo pick, called only from a tap handler after the camera-reason notice
 * has been shown. Lazy-requires expo-image-picker so tests/web never load it
 * at import time. Returns a display name for the chosen photo, or null.
 */
export async function pickPhoto(): Promise<string | null> {
  try {
    const ImagePicker = require('expo-image-picker') as ImagePickerModule;
    let result: { canceled: boolean; assets?: { uri: string; fileName?: string | null }[] } | null = null;
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (perm.status === 'granted') result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    } catch { result = null; }
    if (!result) {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') return null;
      result = await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });
    }
    if (result.canceled) return null;
    const asset = result.assets?.[0];
    if (!asset) return null;
    return asset.fileName ?? asset.uri.split('/').pop() ?? asset.uri;
  } catch {
    return null;
  }
}

/**
 * Sound alert for new orders: asks for notification permission (only from a
 * tap handler) and schedules an immediate local notification with sound.
 * Lazy-require + try/catch: never crashes on web or without permission.
 */
export async function enableSoundAlert(title: string, body: string): Promise<void> {
  try {
    const Notifications = require('expo-notifications') as {
      requestPermissionsAsync: () => Promise<{ status: string }>;
      scheduleNotificationAsync: (req: unknown) => Promise<string>;
    };
    const perm = await Notifications.requestPermissionsAsync();
    if (perm.status !== 'granted') return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null,
    });
  } catch { /* notifications unavailable (web/demo) — note on screen still applies */ }
}
