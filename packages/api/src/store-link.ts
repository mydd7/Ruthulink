// Store listing links for the forced-update screen.
//
// packages/api has no react-native runtime dependency, so this stays pure:
// the URL builder is plain string work and the opener takes the platform
// and an openURL function (apps pass Platform.OS + Linking.openURL).
// That keeps the fallback logic unit-testable without a native runtime.
//
// Package ids come from each app's app.json (android.package) and are
// passed in by the app — never guessed here. Note the apps are not on the
// Play Store yet, so these links only resolve once published; the opener
// must still never crash when market:// is unavailable (no Play Store app,
// Expo Go, emulator without Play services, ...).

export interface StoreUrls {
  /** Native Play Store deep link (Android). */
  marketUrl: string;
  /** Web Play Store listing (fallback, and the only option off Android). */
  webUrl: string;
}

export function storeUrls(packageId: string): StoreUrls {
  const id = encodeURIComponent(packageId.trim());
  return {
    marketUrl: `market://details?id=${id}`,
    webUrl: `https://play.google.com/store/apps/details?id=${id}`,
  };
}

/**
 * Open the store listing for `packageId`. Android tries the native
 * market:// link first and falls back to the web listing if that fails;
 * every other platform (web, iOS — no App Store id exists yet) opens the
 * web listing directly. Resolves true if something opened, false if the
 * package id is empty or every attempt failed. Never throws.
 */
export async function openStoreListing(
  packageId: string,
  platform: string,
  openURL: (url: string) => Promise<unknown>,
): Promise<boolean> {
  if (!packageId.trim()) return false;
  const { marketUrl, webUrl } = storeUrls(packageId);
  const attempts = platform === 'android' ? [marketUrl, webUrl] : [webUrl];
  for (const url of attempts) {
    try {
      await openURL(url);
      return true;
    } catch {
      // market:// unavailable etc. — fall through to the next attempt.
    }
  }
  return false;
}
