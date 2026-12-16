import { create } from 'zustand';
import { DEMO_MODE, demoOrders, type Fulfilment, type Order } from '@rythulink/api';

// Demo mode starts with a small cart from the demo shop so cart/checkout
// show real items and totals (screenshots, phone preview). Real mode: empty.
const demoCart: CartLine[] = DEMO_MODE ? [
  { productId: 'p7', productName: 'Neem Cake 25kg', qty: 2, pricePaise: 88000, weightKg: 25, subsidised: false },
  { productId: 'p8', productName: 'Vermicompost 25kg', qty: 1, pricePaise: 62000, weightKg: 25, subsidised: false },
] : [];

export interface CartLine { productId: string; productName: string; qty: number; pricePaise: number; weightKg: number; subsidised: boolean; }
interface FarmerState {
  cartShopId: string | null; cartShopName: string; cart: CartLine[];
  fulfilment: Fulfilment; address: string; orders: Order[];
  addToCart: (shopId: string, shopName: string, line: CartLine) => void;
  setQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  setFulfilment: (f: Fulfilment) => void; setAddress: (a: string) => void;
  addOrder: (o: Order) => void; updateOrder: (id: string, patch: Partial<Order>) => void;
}
export const useFarmer = create<FarmerState>((set) => ({
  cartShopId: DEMO_MODE ? 's1' : null,
  cartShopName: DEMO_MODE ? 'Demo Sri Sai Fertilisers' : '',
  cart: demoCart, fulfilment: DEMO_MODE ? 'delivery' : 'pickup', address: '',
  orders: demoOrders.filter((o) => o.farmerPhone === '9000000020'),
  addToCart: (shopId, shopName, line) => set((s) => {
    const cart = s.cartShopId === shopId ? [...s.cart] : []; // one shop per order
    const i = cart.findIndex((l) => l.productId === line.productId);
    if (i >= 0) cart[i] = { ...cart[i]!, qty: cart[i]!.qty + line.qty }; else cart.push(line);
    return { cartShopId: shopId, cartShopName: shopName, cart };
  }),
  setQty: (productId, qty) => set((s) => ({
    cart: qty <= 0 ? s.cart.filter((l) => l.productId !== productId)
      : s.cart.map((l) => (l.productId === productId ? { ...l, qty } : l)),
  })),
  clearCart: () => set({ cart: [], cartShopId: null, cartShopName: '' }),
  setFulfilment: (fulfilment) => set({ fulfilment }),
  setAddress: (address) => set({ address }),
  addOrder: (o) => set((s) => ({ orders: [o, ...s.orders] })),
  updateOrder: (id, patch) => set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
}));
export const cartTotalPaise = (cart: CartLine[]) => cart.reduce((s, l) => s + l.pricePaise * l.qty, 0);
export const cartWeightKg = (cart: CartLine[]) => cart.reduce((s, l) => s + l.weightKg * l.qty, 0);
