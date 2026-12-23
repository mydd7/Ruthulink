import type { Order } from '@rythulink/api';

/**
 * Trips tab badge count (#567): the offers the driver can act on right now.
 * Offline drivers get no offers from the server and the Trips list is gated
 * on being online, so stored offers left over from before the driver went
 * offline must not keep advertising trips on the tab badge. Online, count
 * the same offers the Home/Trips lists show: delivery orders still looking
 * for a driver.
 */
export function offerBadgeCount(
  orders: Pick<Order, 'fulfilment' | 'state'>[],
  isOnline: boolean,
): number {
  if (!isOnline) return 0;
  return orders.filter(
    (o) => o.fulfilment === 'delivery'
      && (o.state === 'awaiting_driver' || o.state === 'requested'),
  ).length;
}
