/**
 * Whether the checkout bottom action is disabled (#299).
 *
 * A guest's action is "Log in to order" — send() routes them to login
 * first, so the delivery-address and contact-phone gates must not disable
 * it (they made the one required tap look dead and untappable). Those
 * gates apply only once logged in, when the action actually sends.
 */
export function checkoutActionDisabled(s: {
  sending: boolean;
  cartLength: number;
  shopId: string;
  loggedIn: boolean;
  fulfilment: 'pickup' | 'delivery';
  address: string;
  askContact: boolean;
  contactToSend: string | null;
}): boolean {
  if (s.sending || !s.cartLength || !s.shopId) return true;
  if (!s.loggedIn) return false;
  if (s.fulfilment === 'delivery' && !s.address.trim()) return true;
  if (s.askContact && !s.contactToSend) return true;
  return false;
}
