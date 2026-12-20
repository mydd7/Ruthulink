// Google sign-in config, kept free of React Native imports so it is unit
// testable (#265). iOS and Android OAuth clients are tied to one bundle ID /
// package, so each app keeps its own IDs in app.json `extra.googleClientIds`
// ({ web, ios, android }). EXPO_PUBLIC_GOOGLE_* build env, when set, wins.
// Client IDs are public (they ship in the app); they are not secrets.

export interface GoogleClientIds { web: string; ios: string; android: string }
/** ready: button works. notConfigured: no client ID for this platform.
 *  expoGo: Expo Go cannot receive the Google redirect for our app. */
export type GoogleAvailability = 'ready' | 'notConfigured' | 'expoGo';

const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function googleClientIds(
  extra: unknown, env: Partial<Record<keyof GoogleClientIds, string | undefined>> = {},
): GoogleClientIds {
  const fromExtra = (extra && typeof extra === 'object'
    ? (extra as { googleClientIds?: unknown }).googleClientIds : undefined) as
    Partial<Record<keyof GoogleClientIds, unknown>> | undefined;
  const pick = (k: keyof GoogleClientIds) => clean(env[k]) || clean(fromExtra?.[k]);
  return { web: pick('web'), ios: pick('ios'), android: pick('android') };
}

export function googleClientIdFor(platform: string, ids: GoogleClientIds): string {
  return platform === 'ios' ? ids.ios : platform === 'android' ? ids.android : ids.web;
}

export function googleAvailability(
  platform: string, ids: GoogleClientIds, isExpoGo: boolean,
): GoogleAvailability {
  if (!googleClientIdFor(platform, ids)) return 'notConfigured';
  if (isExpoGo && platform !== 'web') return 'expoGo';
  return 'ready';
}
