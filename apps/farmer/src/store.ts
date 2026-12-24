import { create } from 'zustand';
import { DEMO_MODE, demoOrders, type DeliverySlot, type Fulfilment, type Order } from '@rythulink/api';
import type { OrderAttempt } from './placeOrder';

// Demo mode starts with a small cart from the demo shop so cart/checkout
// show real items and totals (screenshots, phone preview). Live mode starts
// empty and is hydrated from secure-store (see src/persist.ts); orders are
// fetched from the API after login — never seeded with demo orders.
const demoCart: CartLine[] = DEMO_MODE ? [
  { productId: 'p7', productName: 'Neem Cake 25kg', productNameTe: 'వేప పిండి 25 కిలోలు', qty: 2, pricePaise: 88000, weightKg: 25, subsidised: false },
  { productId: 'p8', productName: 'Vermicompost 25kg', productNameTe: 'వానపాము ఎరువు 25 కిలోలు', qty: 1, pricePaise: 62000, weightKg: 25, subsidised: false },
] : [];

export const MAX_QTY = 50;
export interface CartLine {
  productId: string; productName: string;
  // Captured at add-to-cart time so cart/checkout show the Telugu name in
  // live mode too (#325); optional for carts saved before this field existed.
  productNameTe?: string;
  qty: number; pricePaise: number; weightKg: number; subsidised: boolean;
  // Shop's stock at add time (#428) so cart/grid steppers cannot raise qty
  // past the bags available (checkout then rejects as "out of stock").
  // Optional for carts saved before this field existed; refreshed on re-add.
  stockQty?: number;
}

/** Most bags this line may hold: MAX_QTY, or the shop's known stock. */
export function cartLineMaxQty(line: Pick<CartLine, 'stockQty'>): number {
  const stock = line.stockQty;
  return stock !== undefined && Number.isFinite(stock) && stock > 0
    ? Math.min(MAX_QTY, Math.floor(stock))
    : MAX_QTY;
}

/** Name to show for a cart line; `fallbackNameTe` is the catalogue lookup
 *  for lines saved before productNameTe was captured. */
export function cartLineDisplayName(
  line: Pick<CartLine, 'productName' | 'productNameTe'>,
  lang: string,
  fallbackNameTe?: string,
): string {
  if (lang === 'te') return line.productNameTe || fallbackNameTe || line.productName;
  return line.productName;
}
interface FarmerState {
  cartShopId: string | null; cartShopName: string; cart: CartLine[];
  fulfilment: Fulfilment; address: string; orders: Order[];
  // Checkout draft (#557): landmark + delivery slot live here with the
  // address, not in checkout-screen state, so leaving checkout (guest
  // login redirect, back to cart) cannot silently reset the slot to ASAP
  // or blank the landmark the driver needs.
  landmark: string; deliverySlot: DeliverySlot;
  addToCart: (shopId: string, shopName: string, line: CartLine) => void;
  setQty: (productId: string, qty: number) => void;
  /** Undo a cart-line removal (#347): restore line + shop, unless the cart
   *  has since moved to a different shop. Returns whether it restored. */
  restoreCartLine: (shopId: string, shopName: string, line: CartLine, index: number) => boolean;
  clearCart: () => void;
  setFulfilment: (f: Fulfilment) => void; setAddress: (a: string) => void;
  setLandmark: (landmark: string) => void; setDeliverySlot: (slot: DeliverySlot) => void;
  addOrder: (o: Order) => void; updateOrder: (id: string, patch: Partial<Order>) => void;
  setOrders: (orders: Order[]) => void;
  /** Key of the order being sent (#709); kept until the order is in. */
  /** Order alerts (#711). Both are settings of this phone: kept in persist.ts
   *  and through logout. The prompt starts hidden until its value loads. */
  alertsOn: boolean; setAlertsOn: (on: boolean) => void;
  alertPromptDismissed: boolean; setAlertPromptDismissed: (dismissed: boolean) => void;
  orderAttempt: OrderAttempt | null; setOrderAttempt: (a: OrderAttempt | null) => void;
}
export const useFarmer = create<FarmerState>((set, get) => ({
  cartShopId: DEMO_MODE ? 's1' : null,
  cartShopName: DEMO_MODE ? 'Demo Sri Sai Fertilisers' : '',
  cart: demoCart, fulfilment: DEMO_MODE ? 'delivery' : 'pickup', address: '',
  landmark: '', deliverySlot: 'asap',
  orders: DEMO_MODE ? demoOrders.filter((o) => o.farmerPhone === '9000000020') : [],
  addToCart: (shopId, shopName, line) => set((s) => {
    if (!shopId || !line.productId || !Number.isFinite(line.pricePaise) || line.pricePaise <= 0) return s;
    const maxQty = cartLineMaxQty(line);
    const qty = Math.min(maxQty, Math.max(1, Math.floor(line.qty) || 1));
    const cart = s.cartShopId === shopId ? [...s.cart] : []; // one shop per order
    const i = cart.findIndex((l) => l.productId === line.productId);
    if (i >= 0) {
      // Refresh the price too: a stale cart price must not survive a re-add.
      cart[i] = { ...line, qty: Math.min(maxQty, cart[i]!.qty + qty) };
    } else {
      cart.push({ ...line, qty });
    }
    return { cartShopId: shopId, cartShopName: shopName, cart };
  }),
  setQty: (productId, qty) => set((s) => {
    const next = Math.floor(qty);
    const cart = !Number.isFinite(next) || next <= 0
      ? s.cart.filter((l) => l.productId !== productId)
      : s.cart.map((l) => (l.productId === productId ? { ...l, qty: Math.min(cartLineMaxQty(l), next) } : l));
    return cart.length ? { cart } : { cart, cartShopId: null, cartShopName: '' };
  }),
  restoreCartLine: (shopId, shopName, line, index) => {
    const s = get();
    if (!shopId || !line.productId) return false;
    // Cart moved to another shop since the removal: never clobber it.
    if (s.cart.length && s.cartShopId !== shopId) return false;
    if (s.cart.some((l) => l.productId === line.productId)) return false;
    const cart = [...s.cart];
    cart.splice(Math.max(0, Math.min(index, cart.length)), 0,
      { ...line, qty: Math.min(MAX_QTY, Math.max(1, Math.floor(line.qty) || 1)) });
    set({ cart, cartShopId: shopId, cartShopName: shopName });
    return true;
  },
  clearCart: () => set({ cart: [], cartShopId: null, cartShopName: '', orderAttempt: null }),
  setFulfilment: (fulfilment) => set({ fulfilment }),
  setAddress: (address) => set({ address }),
  setLandmark: (landmark) => set({ landmark }),
  setDeliverySlot: (deliverySlot) => set({ deliverySlot }),
  addOrder: (o) => set((s) => ({
    orders: [o, ...s.orders.filter((x) => x.id !== o.id)],
  })),
  updateOrder: (id, patch) => set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
  setOrders: (orders) => set({ orders }),
  alertsOn: false, setAlertsOn: (alertsOn) => set({ alertsOn }),
  alertPromptDismissed: true, setAlertPromptDismissed: (alertPromptDismissed) => set({ alertPromptDismissed }),
  orderAttempt: null,
  setOrderAttempt: (orderAttempt) => set({ orderAttempt }),
}));
/**
 * #452: true when adding from `shopId` would silently drop the current
 * cart's lines (one shop per order). Callers must confirm with the
 * farmer first; empty carts and same-shop adds never need it.
 */
export function cartSwitchClears(
  s: { cart: CartLine[]; cartShopId: string | null }, shopId: string,
): boolean {
  return s.cart.length > 0 && s.cartShopId !== null && s.cartShopId !== shopId;
}
export const cartTotalPaise = (cart: CartLine[]) =>
  cart.reduce((s, l) => s + (Number.isFinite(l.pricePaise) ? l.pricePaise : 0) * (l.qty || 0), 0);
export const cartWeightKg = (cart: CartLine[]) =>
  cart.reduce((s, l) => s + (Number.isFinite(l.weightKg) ? l.weightKg : 0) * (l.qty || 0), 0);

/**
 * Landmark/slot from a saved cart payload (#557). Payloads saved before
 * these fields existed, or with invalid values, fall back to blank/ASAP
 * instead of breaking checkout hydration.
 */
export function savedCheckoutDraft(
  saved: { landmark?: unknown; deliverySlot?: unknown } | undefined | null,
): { landmark: string; deliverySlot: DeliverySlot } {
  const slot = saved?.deliverySlot;
  return {
    landmark: typeof saved?.landmark === 'string' ? saved.landmark : '',
    deliverySlot: slot === 'morning' || slot === 'evening' ? slot : 'asap',
  };
}
/** Line weight for display (#512): pack weight is unknown when the catalogue
 *  never recorded it (weight_kg defaults to 0), so return null instead of
 *  letting the cart render a fake "0 kg". */
export const cartLineWeightKg = (line: Pick<CartLine, 'weightKg' | 'qty'>): number | null =>
  Number.isFinite(line.weightKg) && line.weightKg > 0 ? line.qty * line.weightKg : null;

/** Cart total weight for display (#512): only when every line's pack weight
 *  is known — a partial sum presented as the total is a fake number. The
 *  delivery-fee quote keeps using cartWeightKg (known sum; 0 = no light rule). */
export const knownCartWeightKg = (cart: CartLine[]): number | null => {
  if (!cart.length) return null;
  let total = 0;
  for (const l of cart) {
    const w = cartLineWeightKg(l);
    if (w === null) return null;
    total += w;
  }
  return total;
};
