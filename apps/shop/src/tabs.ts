// Shop bottom tabs (#577). Kept as pure data so a test can prove every
// route that shows the tab bar also has a tab: /history used to be in
// TAB_ROUTES with no matching tab, so TabBar clamped the active index to
// 0 and parked the selection pill under Home while the owner was on
// History, with no tab marked selected.
import type { IconName } from '@rythulink/ui';
import type { TranslationKey } from '@rythulink/i18n';

export interface ShopTab {
  key: string;
  labelKey: TranslationKey;
  icon: IconName;
}

export const SHOP_TABS: ShopTab[] = [
  { key: '/home', labelKey: 'home', icon: 'home-outline' },
  { key: '/orders', labelKey: 'orders', icon: 'receipt-text-outline' },
  { key: '/stock', labelKey: 'stock', icon: 'package-variant-closed' },
  { key: '/history', labelKey: 'history', icon: 'history' },
  { key: '/profile', labelKey: 'profile', icon: 'account-outline' },
];

/** Routes that show the tab bar — exactly the tab keys, nothing more. */
export const TAB_ROUTES: string[] = SHOP_TABS.map((tab) => tab.key);
