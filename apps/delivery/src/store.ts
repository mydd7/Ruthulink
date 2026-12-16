import { create } from 'zustand';
import { demoOrders, type Order } from '@rythulink/api';
import { MY_DRIVER } from './lib';

// Trip offers: delivery orders still looking for a driver. Plus derived demo
// trips (same shops/villages, delivered) so history/earnings are reachable.
const offers = demoOrders.filter(
  (o) => o.fulfilment === 'delivery' && (o.state === 'awaiting_driver' || o.state === 'requested'),
);
const seed = offers[0] ?? demoOrders[0]!;
const pastTrips: Order[] = [
  {
    ...seed, id: 't1', state: 'delivered', driverName: MY_DRIVER.name,
    villageId: 'v2', villageName: 'Demo Kothapalli', deliveryFeePaise: 20000,
    createdAt: 'today 7:30 AM',
  },
  {
    ...seed, id: 't2', state: 'delivered', driverName: MY_DRIVER.name,
    villageId: 'v3', villageName: 'Demo Lingapur', deliveryFeePaise: 15000,
    createdAt: 'yesterday 4:45 PM',
  },
];

export type TripStage = 'offer' | 'toShop' | 'bags' | 'handover' | 'done';
export interface TripProgress {
  stage: TripStage;
  feeReceived: boolean;
  report?: 'damage' | 'farmer_unavailable';
}

interface DeliveryState {
  isOnline: boolean;
  orders: Order[];
  progress: Record<string, TripProgress>;
  setOnline: (online: boolean) => void;
  updateOrder: (id: string, patch: Partial<Order>) => void;
  setProgress: (id: string, patch: Partial<TripProgress>) => void;
}

export const useDelivery = create<DeliveryState>((set) => ({
  isOnline: MY_DRIVER.isOnline,
  orders: [...offers, ...pastTrips],
  progress: {},
  setOnline: (isOnline) => set({ isOnline }),
  updateOrder: (id, patch) => set((s) => ({
    orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)),
  })),
  setProgress: (id, patch) => set((s) => ({
    progress: {
      ...s.progress,
      [id]: { stage: 'offer', feeReceived: false, ...s.progress[id], ...patch },
    },
  })),
}));

export const progressFor = (
  progress: Record<string, TripProgress>,
  order: Order,
): TripProgress => progress[order.id]
  ?? { stage: order.state === 'delivered' ? 'done' : 'offer', feeReceived: order.state === 'delivered' };
