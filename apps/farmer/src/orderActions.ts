// What a farmer can do on an order, matching the server's rules
// (backend/app/routes.py cancel_order and dispute_order). Pure so it is
// unit-tested; the order screen only reads these.
import type { Order, OrderState } from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';

/** States the order screen stops polling in (nothing more will change). */
export const TERMINAL_STATES: OrderState[] = [
  'delivered', 'collected', 'rejected', 'cancelled', 'expired', 'disputed', 'returned',
];

const CANCELLABLE: OrderState[] = ['requested', 'accepted', 'awaiting_driver', 'awaiting_payment'];
const DISPUTABLE: OrderState[] = [
  'paid', 'ready', 'collected', 'out_for_delivery', 'delivered', 'returning', 'returned',
];

/** #134: cancel is allowed until payment is declared. */
export function canCancel(order: Pick<Order, 'state' | 'paymentDeclared'>): boolean {
  return CANCELLABLE.includes(order.state) && !order.paymentDeclared;
}

/** #135: a farmer who paid but whose shop never confirmed must have a remedy. */
export function canDispute(order: Pick<Order, 'state' | 'paymentDeclared'>): boolean {
  if (order.state === 'awaiting_payment') return Boolean(order.paymentDeclared);
  return DISPUTABLE.includes(order.state);
}

/** #136: whole minutes left to pay from the server deadline; 0 once it has
 *  passed; null when the server sent no deadline. */
export function payMinutesLeft(order: Pick<Order, 'paymentDeadline'>, now = Date.now()): number | null {
  if (!order.paymentDeadline) return null;
  const at = new Date(order.paymentDeadline).getTime();
  if (!Number.isFinite(at)) return null;
  return Math.max(0, Math.ceil((at - now) / 60_000));
}

const SLOT_LABELS: Record<string, TranslationKey> = {
  asap: 'slotAsap', morning: 'slotMorning', evening: 'slotEvening',
};

/** #155: label key for the delivery slot the farmer chose, so the order
 *  screen can show it back (shop/driver already do). Undefined for pickup
 *  orders — including a local switch-to-pickup that has not refetched yet,
 *  where deliverySlot may still be set — and when no slot was chosen. */
export function slotLabelKey(order: Pick<Order, 'fulfilment' | 'deliverySlot'>): TranslationKey | undefined {
  if (order.fulfilment !== 'delivery' || !order.deliverySlot) return undefined;
  return SLOT_LABELS[order.deliverySlot];
}
