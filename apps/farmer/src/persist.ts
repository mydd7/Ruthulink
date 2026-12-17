// Launch persistence: session/token/queue (packages/api), language, and
// the farmer cart — so a restart mid-checkout keeps cart + login + location.
// expo-secure-store is already a dependency; web falls back to localStorage.
import * as SecureStore from 'expo-secure-store';
import {
  initPersistence, kvGetChunked, kvSetChunked, type KVAdapter,
} from '@rythulink/api';
import { hydrateLang, useLangStore } from '@rythulink/i18n';
import { useFarmer, type CartLine } from './store';

const LANG_KEY = 'rythulink.lang.v1';
const CART_KEY = 'rythulink.farmer.cart.v1';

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
}

let started = false;
export async function initAppPersistence(): Promise<void> {
  if (started) return;
  started = true;
  const kv = adapter();
  await initPersistence(kv);

  try { hydrateLang(await kv.get(LANG_KEY)); } catch { /* ignore */ }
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
        ).map((l) => ({ ...l, qty: Math.min(50, Math.floor(l.qty)) }));
        useFarmer.setState({
          cart,
          cartShopId: cart.length ? (saved.cartShopId ?? null) : null,
          cartShopName: cart.length ? (saved.cartShopName ?? '') : '',
          fulfilment: saved.fulfilment === 'delivery' ? 'delivery' : 'pickup',
          address: saved.address ?? '',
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
      };
      void kvSetChunked(kv, CART_KEY, JSON.stringify(payload)).catch(() => undefined);
    }, 250);
  });
}
