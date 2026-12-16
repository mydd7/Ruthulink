// Types mirror docs/API_CONTRACT.md and the backend OpenAPI schema.
// packages/api/scripts/generate-client.mjs regenerates src/generated.ts from
// a running backend's /openapi.json; these hand-checked types are the fallback.
export type Role = 'farmer' | 'shop' | 'driver' | 'admin';
export type OrderState =
  | 'requested' | 'accepted' | 'awaiting_driver' | 'awaiting_payment' | 'paid'
  | 'ready' | 'collected' | 'out_for_delivery' | 'delivered'
  | 'rejected' | 'cancelled' | 'expired' | 'disputed';
export type Fulfilment = 'pickup' | 'delivery';

export interface Village { id: string; name: string; nameTe: string; mandal: string; lat: number; lng: number; }
export interface Product {
  id: string; name: string; nameTe: string; category: string; unit: string;
  weightKg: number; mrpPaise: number; subsidised: boolean; availabilityOnly: boolean;
  description: string;
  descriptionTe?: string;
}
export interface Shop {
  id: string; name: string; villageId: string; villageName: string;
  authorisationNo: string; authorisationExpiry: string; upiId: string;
  phone: string; openingHours: string; isOpen: boolean; approved: boolean;
  lat: number; lng: number; distanceKm?: number; rating?: number;
}
export interface ShopStock {
  shopId: string; productId: string; qty: number; pricePaise: number;
  outOfStock: boolean; updatedAt: string;
}
export interface ProductShopOffer {
  shop: Shop; stock: ShopStock; distanceKm: number;
}
export interface OrderItem { productId: string; productName: string; qty: number; pricePaise: number; weightKg: number; }
export interface Order {
  id: string; farmerName: string; farmerPhone: string; shopId: string; shopName: string;
  villageId: string; villageName: string; fulfilment: Fulfilment; state: OrderState;
  items: OrderItem[]; itemTotalPaise: number; deliveryFeePaise: number;
  paymentMethod?: 'upi' | 'cash'; pickupCode: string; deliveryOtp: string;
  driverName?: string; address?: string; createdAt: string; billPhotoUrl?: string;
  rejectReason?: string; disputeReason?: string; rating?: number;
}
export interface Driver {
  id: string; name: string; phone: string; vehicleType: string; capacityKg: number;
  isOnline: boolean; approved: boolean; villageId: string;
}
export const rupees = (paise: number) => Math.round(paise / 100).toLocaleString('en-IN');
export const orderWeightKg = (o: Pick<Order, 'items'>) => o.items.reduce((s, i) => s + i.weightKg * i.qty, 0);
export const orderBags = (o: Pick<Order, 'items'>) => o.items.reduce((s, i) => s + i.qty, 0);
