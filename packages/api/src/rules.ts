import type { Fulfilment, OrderState, Product } from './types';

// Shared business rules — backend enforces the same rules server-side.
export const ORDER_TRANSITIONS: Record<OrderState, OrderState[]> = {
  requested: ['accepted', 'rejected', 'cancelled', 'expired'],
  accepted: ['awaiting_driver', 'awaiting_payment', 'cancelled', 'expired'],
  awaiting_driver: ['awaiting_payment', 'accepted', 'cancelled', 'expired'],
  awaiting_payment: ['paid', 'cancelled', 'expired'],
  paid: ['ready', 'disputed'],
  ready: ['collected', 'out_for_delivery', 'disputed'],
  collected: ['disputed'],
  out_for_delivery: ['delivered', 'disputed'],
  delivered: ['disputed'],
  rejected: [], cancelled: [], expired: [], disputed: [],
};
export const canTransition = (from: OrderState, to: OrderState) => ORDER_TRANSITIONS[from].includes(to);

/** Delivery fee: base ₹100 + ₹20/km, rounded to ₹10. Shown before ordering, paid to driver. */
export function deliveryFeePaise(distanceKm: number): number {
  const rupeesFee = Math.round((100 + 20 * Math.max(0, distanceKm)) / 10) * 10;
  return rupeesFee * 100;
}
export function fulfilmentAllowed(product: Product, fulfilment: Fulfilment): { ok: boolean; reason?: 'urea' | 'subsidised' } {
  if (product.availabilityOnly) return { ok: false, reason: 'urea' };
  if (product.subsidised && fulfilment === 'delivery') return { ok: false, reason: 'subsidised' };
  return { ok: true };
}
export const priceWithinMrp = (pricePaise: number, product: Product) => pricePaise > 0 && pricePaise <= product.mrpPaise;
export const shopVisible = (authorisationExpiry: string, approved: boolean, today = new Date()) =>
  approved && new Date(authorisationExpiry + 'T23:59:59') >= today;
export const vehicleFits = (capacityKg: number, orderWeightKg: number) => capacityKg >= orderWeightKg;
export const isValidIndianPhone = (p: string) => /^[6-9]\d{9}$/.test(p.replace(/\s/g, ''));
