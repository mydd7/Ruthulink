import { create } from 'zustand';
import { DEMO_MODE, demoOrders, demoStock, type Order, type ShopStock } from '@rythulink/api';
import { MY_SHOP } from './lib';

// Demo seed: this shop's orders from demoOrders, plus derived demo orders
// (same products/farmers, other states) so every shop action — accept,
// confirm payment, mark ready, enter code, history — is reachable in demo.
const base = demoOrders.filter((o) => o.shopId === MY_SHOP.id);
const pickupSeed = demoOrders.find((o) => o.id === 'o2') ?? demoOrders[0]!;
const deliverySeed = demoOrders.find((o) => o.id === 'o1') ?? demoOrders[0]!;
const derived: Order[] = [
  {
    ...pickupSeed, id: 'o4', shopId: MY_SHOP.id, shopName: MY_SHOP.name,
    farmerName: 'Demo Farmer 3', farmerPhone: '9000000022',
    state: 'awaiting_payment', paymentMethod: 'upi', createdAt: 'today 8:50 AM',
  },
  {
    ...deliverySeed, id: 'o5', farmerName: 'Demo Farmer 4', farmerPhone: '9000000023',
    villageId: 'v3', villageName: 'Demo Lingapur', state: 'paid',
    paymentMethod: 'upi', createdAt: 'today 8:20 AM',
  },
  {
    ...pickupSeed, id: 'o6', shopId: MY_SHOP.id, shopName: MY_SHOP.name,
    farmerName: 'Demo Farmer 5', farmerPhone: '9000000024',
    state: 'ready', createdAt: 'today 7:45 AM',
  },
  {
    ...deliverySeed, id: 'o7', farmerName: 'Demo Farmer 6', farmerPhone: '9000000025',
    state: 'delivered', paymentMethod: 'upi', createdAt: 'yesterday 5:10 PM',
  },
  {
    ...pickupSeed, id: 'o8', shopId: MY_SHOP.id, shopName: MY_SHOP.name,
    farmerName: 'Demo Farmer 7', farmerPhone: '9000000026',
    state: 'collected', createdAt: 'yesterday 3:30 PM',
  },
];

interface ShopState {
  isOpen: boolean;
  shopName: string;
  orders: Order[];
  stock: ShopStock[];
  setOpen: (open: boolean) => void;
  setShopName: (name: string) => void;
  updateOrder: (id: string, patch: Partial<Order>) => void;
  setOrders: (orders: Order[]) => void;
  setStock: (stock: ShopStock[]) => void;
}

export const useShop = create<ShopState>((set) => ({
  isOpen: DEMO_MODE ? MY_SHOP.isOpen : false,
  shopName: DEMO_MODE ? MY_SHOP.name : '',
  // Live mode: orders/stock are fetched from the API, never demo-seeded.
  orders: DEMO_MODE ? [...base, ...derived] : [],
  stock: DEMO_MODE ? demoStock.filter((s) => s.shopId === MY_SHOP.id) : [],
  setOpen: (isOpen) => set({ isOpen }),
  setShopName: (shopName) => set({ shopName }),
  setOrders: (orders) => set({ orders }),
  updateOrder: (id, patch) => set((s) => ({
    orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)),
  })),
  setStock: (stock) => set({ stock }),
}));

export const ACTIVE_STATES = [
  'requested', 'accepted', 'awaiting_driver', 'awaiting_payment', 'paid', 'ready', 'out_for_delivery',
] as const;
export const PAST_STATES = ['collected', 'delivered', 'rejected', 'cancelled', 'expired', 'disputed'] as const;
