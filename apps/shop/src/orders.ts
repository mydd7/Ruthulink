// Pure order helpers for the shop app: what needs the shop's attention,
// list filters, deadlines and server-error messages. No React/native
// imports so they are unit-testable.
import type { Order, OrderState } from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';

export type OrderFilter = 'all' | 'new' | 'payment' | 'pack' | 'handover';

export const FILTER_STATES: Record<Exclude<OrderFilter, 'all'>, readonly OrderState[]> = {
  new: ['requested', 'accepted'],
  payment: ['awaiting_driver', 'awaiting_payment'],
  pack: ['paid'],
  handover: ['ready', 'out_for_delivery', 'returning'],
};

export const FILTER_LABEL: Record<OrderFilter, TranslationKey> = {
  all: 'filterAll',
  new: 'filterNew',
  payment: 'filterPayment',
  pack: 'filterPack',
  handover: 'filterHandover',
};

/** True when the shop has to do something now (not waiting on others). */
export function needsShopAction(o: Order): boolean {
  if (o.state === 'requested' || o.state === 'paid' || o.state === 'ready' || o.state === 'returning') return true;
  return o.state === 'awaiting_payment' && Boolean(o.paymentDeclared);
}

/** The shop's next step for an order, or null when it waits on others. */
export function nextStepKey(o: Order): TranslationKey | null {
  switch (o.state) {
    case 'requested': return 'stepAcceptOrReject';
    case 'awaiting_driver': return 'stepWaitDriver';
    case 'awaiting_payment': return o.paymentDeclared ? 'stepCheckPayment' : 'stepWaitPayment';
    case 'paid': return 'stepPack';
    case 'ready': return o.fulfilment === 'delivery' ? 'stepHandoverDriver' : 'stepHandoverFarmer';
    case 'out_for_delivery': return 'stepWithDriver';
    case 'returning': return 'confirmReturn';
    default: return null;
  }
}

const PRIORITY: Partial<Record<OrderState, number>> = {
  requested: 0, awaiting_payment: 1, paid: 2, ready: 3, returning: 3,
};

/** Most urgent first (new requests, then payments to check, packing,
 *  handover); keeps the server's newest-first order within each group. */
export function sortByUrgency(orders: Order[]): Order[] {
  const rank = (o: Order) => (needsShopAction(o) ? (PRIORITY[o.state] ?? 4) : 5);
  return orders
    .map((o, i) => ({ o, i }))
    .sort((a, b) => rank(a.o) - rank(b.o) || a.i - b.i)
    .map((x) => x.o);
}

export function filterOrders(orders: Order[], filter: OrderFilter): Order[] {
  if (filter === 'all') return orders;
  const states = FILTER_STATES[filter];
  return orders.filter((o) => states.includes(o.state));
}

/** Whole minutes left until an ISO deadline; null when unknown, 0 when past. */
export function minutesLeft(deadline: string | undefined, now = Date.now()): number | null {
  if (!deadline) return null;
  const at = new Date(deadline).getTime();
  if (!Number.isFinite(at)) return null;
  return Math.max(0, Math.ceil((at - now) / 60_000));
}

/** Days until a YYYY-MM-DD licence expiry (negative once expired). */
export function daysUntil(dateText: string | null | undefined, now = new Date()): number | null {
  if (!dateText || !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) return null;
  const end = new Date(`${dateText}T23:59:59`).getTime();
  if (!Number.isFinite(end)) return null;
  return Math.floor((end - now.getTime()) / 86_400_000);
}

export function isToday(createdAt: string, now = new Date()): boolean {
  if (createdAt.startsWith('today')) return true;
  const d = new Date(createdAt);
  return Number.isFinite(d.getTime()) && d.toDateString() === now.toDateString();
}

/** Turn a server rejection into a message the shop owner can act on. */
export function syncErrorKey(status: number | undefined, message: string | undefined): TranslationKey {
  const m = (message ?? '').toLowerCase();
  if (status === 429) return 'errTooManyCodes';
  if (m.includes('wrong code')) return 'wrongOtp';
  if (m.includes('insufficient stock')) return 'errStockShort';
  if (m.includes('not declared payment') || m.includes('has not declared')) return 'errNotPaidYet';
  if (m.includes('accept window expired')) return 'errAcceptExpired';
  if (m.includes('authorisation expired') || m.includes('suspended')) return 'errShopNotAllowed';
  if (m.includes('above mrp')) return 'errPriceAboveMrp';
  if (status === 409) return 'errOrderChanged';
  return 'errorGeneric';
}

/** 0–24 hour -> "8:00 AM" style label (24 = midnight close). */
export function hourLabel(hour: number): string {
  const h = ((Math.round(hour) % 24) + 24) % 24;
  const suffix = h < 12 ? 'AM' : 'PM';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}:00 ${suffix}`;
}

export const openingHoursText = (open: number, close: number) =>
  `${hourLabel(open)} – ${hourLabel(close)}`;

/** Auto-insert dashes while typing a YYYY-MM-DD date on a number pad. */
export function formatDateInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

/** Read back "8:00 AM – 8:00 PM" (what openingHoursText writes). Falls back to 8–20. */
export function parseOpeningHours(text: string | undefined): [number, number] {
  const found = [...(text ?? '').matchAll(/(\d{1,2})(?::\d{2})?\s*(AM|PM)/gi)].map((m) => {
    const h = Number(m[1]) % 12;
    return (m[2] ?? '').toUpperCase() === 'PM' ? h + 12 : h;
  });
  const [open, closeRaw] = found;
  if (open === undefined || closeRaw === undefined) return [8, 20];
  const close = closeRaw === 0 ? 24 : closeRaw;
  return close > open ? [open, close] : [8, 20];
}

export const UPI_PATTERN = /^[\w.\-]{2,}@[a-zA-Z]{2,}$/;
