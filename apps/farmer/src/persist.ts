// Launch persistence: session/token/queue (packages/api), language, and
// the farmer cart — so a restart mid-checkout keeps cart + login + location.
// expo-secure-store is already a dependency; web falls back to localStorage.
import * as SecureStore from 'expo-secure-store';
import {
  initPersistence, kvGetChunked, kvSetChunked, parseDirectoryOverlay, setDirectoryOverlay,
  useDirectory, hydrateCatalogue, useCatalogue, stripBestOffers, type KVAdapter,
} from '@rythulink/api';
import { hydrateLang, useLangStore } from '@rythulink/i18n';
import { useFarmer, cartLineMaxQty, savedCheckoutDraft, type CartLine } from './store';
import { savedAttempt } from './placeOrder';

const LANG_KEY = 'rythulink.lang.v1';
const CART_KEY = 'rythulink.farmer.cart.v1';
const ALERTS_KEY = 'rythulink.farmer.alerts.v1';
const ALERT_PROMPT_KEY = 'rythulink.farmer.alertprompt.v1';
// Live shop-directory overlay (#16): only what differs from the bundled list.
const DIRECTORY_KEY = 'rythulink.farmer.directory.v1';
// Last product list that loaded live (#14), for offline / slow network.
const CATALOGUE_KEY = 'rythulink.farmer.catalogue.v1';

function adapter(): KVAdapter {
  const web = () => (globalThis as { localStorage?: Storage }).localStorage;
  return {
    get: async (k) => {
      try { return await SecureStore.getItemAsync(k); }
      catch { try { return web()?.getItem(k) ?? null; } catch { return null; } }
    },
    set: async (k, v) => {
      try { await SecureStore.setItemAsync(k, v); }
      catch { try { web()?.setItem(k, v); } catch { /* ignore */ } }
    },
    del: async (k) => {
      try { await SecureStore.deleteItemAsync(k); }
      catch { try { web()?.removeItem(k); } catch { /* ignore */ } }
    },
  };
}

interface SavedCart {
  cartShopId: string | null; cartShopName: string; cart: CartLine[];
  fulfilment: 'pickup' | 'delivery'; address: string;
  // Checkout draft (#557); optional so pre-#557 payloads still load.
  landmark?: string; deliverySlot?: string;
  // Key of an order that was being sent (#709).
  orderAttempt?: unknown;
}

let started = false;
export async function initAppPersistence(): Promise<void> {
  if (started) return;
  started = true;
  const kv = adapter();
  await initPersistence(kv);

  try { hydrateLang(await kv.get(LANG_KEY)); } catch { /* ignore */ }

  // Order alerts (#711): on/off, and whether the one-time prompt was answered.
  try { useFarmer.getState().setAlertsOn((await kv.get(ALERTS_KEY)) === '1'); } catch { /* ignore */ }
  try { useFarmer.getState().setAlertPromptDismissed((await kv.get(ALERT_PROMPT_KEY)) === '1'); } catch { /* ignore */ }
  useFarmer.subscribe((s, prev) => {
    if (s.alertsOn !== prev.alertsOn) void kv.set(ALERTS_KEY, s.alertsOn ? '1' : '0').catch(() => undefined);
    if (s.alertPromptDismissed !== prev.alertPromptDismissed) {
      void kv.set(ALERT_PROMPT_KEY, s.alertPromptDismissed ? '1' : '0').catch(() => undefined);
    }
  });

  // Last live directory, so pins/phones/new shops survive a restart offline.
  // A newer live fetch this launch wins (setDirectoryOverlay checks fetchedAt).
  try {
    const raw = await kvGetChunked(kv, DIRECTORY_KEY);
    const cached = raw ? parseDirectoryOverlay(JSON.parse(raw)) : null;
    if (cached) setDirectoryOverlay(cached);
  } catch { /* corrupt cache: bundled list still works */ }
  try {
    const raw = await kvGetChunked(kv, CATALOGUE_KEY);
    if (raw) hydrateCatalogue(JSON.parse(raw));
  } catch { /* corrupt cache: live load still works */ }
  // Save only when a new live list arrives (savedAt changes), not on every
  // fallback; the list is ~25 KB, so skip identical copies.
  let lastSavedJson = '';
  useCatalogue.subscribe((st, prev) => {
    if (!st.products || st.savedAt === null || st.savedAt === prev.savedAt) return;
    // #750: never persist live best prices — a stale price must not pose
    // as live after a restart (hydrateCatalogue strips again defensively).
    const saved = stripBestOffers(st.products);
    const json = JSON.stringify(saved);
    if (json === lastSavedJson) return;
    lastSavedJson = json;
    void kvSetChunked(kv, CATALOGUE_KEY, JSON.stringify({ savedAt: st.savedAt, products: saved }))
      .catch(() => undefined);
  });
  useDirectory.subscribe((st, prev) => {
    if (st.overlay && st.overlay !== prev.overlay) {
      void kvSetChunked(kv, DIRECTORY_KEY, JSON.stringify(st.overlay)).catch(() => undefined);
    }
  });
  useLangStore.subscribe((s) => { void kv.set(LANG_KEY, s.lang).catch(() => undefined); });

  try {
    const raw = await kvGetChunked(kv, CART_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SavedCart>;
      const current = useFarmer.getState();
      // Don't overwrite a cart the user already started this launch.
      if (current.cart.length === 0 && Array.isArray(saved.cart)) {
        const cart = saved.cart.filter(
          (l): l is CartLine => !!l && typeof l.productId === 'string'
            && Number.isFinite(l.pricePaise) && l.pricePaise > 0
            && Number.isFinite(l.qty) && l.qty > 0,
        ).map((l) => ({
          ...l,
          qty: Math.min(cartLineMaxQty(l), Math.floor(l.qty)), // #428
          // #325: only a real string may ride along as the Telugu name.
          productNameTe: typeof l.productNameTe === 'string' ? l.productNameTe : undefined,
        }));
        useFarmer.setState({
          cart,
          cartShopId: cart.length ? (saved.cartShopId ?? null) : null,
          cartShopName: cart.length ? (saved.cartShopName ?? '') : '',
          fulfilment: saved.fulfilment === 'delivery' ? 'delivery' : 'pickup',
          address: saved.address ?? '',
          ...savedCheckoutDraft(saved),
          orderAttempt: savedAttempt(saved.orderAttempt),
        });
      }
    }
  } catch { /* ignore */ }

  let timer: ReturnType<typeof setTimeout> | null = null;
  useFarmer.subscribe((s) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const payload: SavedCart = {
        cartShopId: s.cartShopId, cartShopName: s.cartShopName, cart: s.cart,
        fulfilment: s.fulfilment, address: s.address,
        landmark: s.landmark, deliverySlot: s.deliverySlot,
        orderAttempt: s.orderAttempt,
      };
      void kvSetChunked(kv, CART_KEY, JSON.stringify(payload)).catch(() => undefined);
    }, 250);
  });
}
