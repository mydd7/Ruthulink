import type { TranslationKey } from '@rythulink/i18n';

export interface ShopStatus { claimed: boolean; approved: boolean }

export interface ShopStatusBadge {
  labelKey: TranslationKey;
  tone: 'ok' | 'amber' | 'neutral';
  icon: 'cart-outline' | 'clock-outline' | 'phone-outline';
}

/**
 * Honest orderable status for a directory shop (#341), shared by the home
 * top-10 and the all-shops list. Only an approved shop may look orderable;
 * unknown status (live fetch failed / demo) gets no badge, never a guess.
 */
export function shopStatusBadge(status: ShopStatus | undefined): ShopStatusBadge | null {
  if (!status) return null;
  if (status.approved) return { labelKey: 'orderHere', tone: 'ok', icon: 'cart-outline' };
  if (status.claimed) return { labelKey: 'joiningSoon', tone: 'amber', icon: 'clock-outline' };
  return { labelKey: 'notYetOnRythuLink', tone: 'neutral', icon: 'phone-outline' };
}

/**
 * Licence line for the shop page (#416). An approved shop (or one with
 * live stock rows, which the backend only serves for approved +
 * licence-valid shops) must never read "licence verification pending".
 * Unknown status shows nothing — never a guessed licence state.
 */
export function shopLicenceLineKey(
  status: ShopStatus | undefined,
  liveStockCount: number,
): 'licencePending' | 'orderHere' | null {
  if (status?.approved || liveStockCount > 0) return 'orderHere';
  if (status) return 'licencePending';
  return null;
}

/** Live directory rows -> claimed/approved by shop id. */
export function shopStatusMap(
  rows: { id: string; claimed?: boolean; approved: boolean }[] | undefined,
): Map<string, ShopStatus> {
  const map = new Map<string, ShopStatus>();
  for (const s of rows ?? []) {
    map.set(s.id, { claimed: Boolean(s.claimed), approved: s.approved });
  }
  return map;
}

/**
 * Warn when the live directory refresh failed (#526 All-shops, #532 Home):
 * every status badge silently vanishes (unknown = no badge) and the shop
 * list may be the stale seeded/cached copy, so it must not look current.
 * Demo mode never fetches the directory, so it never warns.
 */
export function showDirectoryStaleNotice(args: {
  demoMode: boolean; isError: boolean;
}): boolean {
  return !args.demoMode && args.isError;
}
