import { create } from 'zustand';
import { DEMO_MODE, demoOrders, type Order } from '@rythulink/api';
import { MY_DRIVER, type ReportKind } from './lib';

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

export type TripStage = 'offer' | 'toShop' | 'bags' | 'handover' | 'returning' | 'done' | 'closed';
export interface TripProgress {
  stage: TripStage;
  feeReceived: boolean;
  feeMethod?: 'cash' | 'upi';
  report?: ReportKind;
  /** Handover saved offline: waiting for the server to check the OTP. */
  pendingDelivery?: boolean;
}

interface DeliveryState {
  isOnline: boolean;
  driverName: string;
  capacityKg: number;
  orders: Order[];
  progress: Record<string, TripProgress>;
  setOnline: (online: boolean) => void;
  setDriverName: (name: string) => void;
  setCapacityKg: (kg: number) => void;
  updateOrder: (id: string, patch: Partial<Order>) => void;
  setOrders: (orders: Order[]) => void;
  setProgress: (id: string, patch: Partial<TripProgress>) => void;
  /** Back to launch state; called on any logout so the next driver on a
   *  shared phone never sees this driver's trips/progress/name (#549). */
  reset: () => void;
}

/** True exactly when a session ends (manual logout, delete, 401). */
export const isLogoutTransition = (wasLoggedIn: boolean, loggedIn: boolean): boolean =>
  wasLoggedIn && !loggedIn;

const initialState = () => ({
  isOnline: DEMO_MODE ? MY_DRIVER.isOnline : false,
  driverName: DEMO_MODE ? MY_DRIVER.name : '',
  capacityKg: DEMO_MODE ? MY_DRIVER.capacityKg : 0,
  // Live mode: offers/trips are fetched from the API, never demo-seeded.
  orders: DEMO_MODE ? [...offers, ...pastTrips] : [],
  progress: {} as Record<string, TripProgress>,
});

export const useDelivery = create<DeliveryState>((set) => ({
  ...initialState(),
  setOnline: (isOnline) => set({ isOnline }),
  setDriverName: (driverName) => set({ driverName }),
  setCapacityKg: (capacityKg) => set({ capacityKg }),
  setOrders: (orders) => set({ orders }),
  updateOrder: (id, patch) => set((s) => ({
    orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)),
  })),
  reset: () => set(initialState()),
  setProgress: (id, patch) => set((s) => ({
    progress: {
      ...s.progress,
      [id]: { stage: 'offer', feeReceived: false, ...s.progress[id], ...patch },
    },
  })),
}));

/** Trip stage from the order's state on the server (the source of truth). */
export function serverStage(order: Order): TripStage {
  switch (order.state) {
    case 'delivered':
    case 'returned':
      return 'done';
    case 'returning':
      return 'returning';
    case 'out_for_delivery':
      return 'handover';
    case 'paid':
    case 'ready':
      return order.loadedAt ? 'bags' : 'toShop';
    case 'awaiting_payment':
      return order.driverName ? 'toShop' : 'offer';
    case 'awaiting_driver':
    case 'requested':
    case 'accepted':
      return 'offer';
    default:
      return 'closed'; // cancelled, expired, rejected, disputed
  }
}

/**
 * Stage shown for a trip. The server state wins, so a restart, a hand-back
 * or the shop entering the pickup code always shows the right step. Local
 * progress only adds what the server can't know yet: an accept still
 * waiting to sync, and "I'm at the shop" before the bag check is sent.
 * Earlier the local stage always won, so the app could show a trip as
 * delivered that the server had refused.
 */
export const progressFor = (
  progress: Record<string, TripProgress>,
  order: Order,
  acceptQueued = false,
): TripProgress => {
  const local = progress[order.id];
  const server = serverStage(order);
  let stage = server;
  if (server === 'offer' && acceptQueued) stage = 'toShop';
  else if (server === 'toShop' && local?.stage === 'bags') stage = 'bags';
  const feeReceived = local?.feeReceived ?? Boolean(order.feeReceived);
  return {
    stage,
    feeReceived,
    ...(local?.feeMethod ?? order.feeMethod ? { feeMethod: local?.feeMethod ?? order.feeMethod } : {}),
    ...(local?.report ? { report: local.report } : {}),
    ...(local?.pendingDelivery && server === 'handover' ? { pendingDelivery: true } : {}),
  };
};
