import type { TripStage } from './store';

// #742 (split from virtual-user #729): when the active-trip screen offers
// Call shop. From accept through returning the driver may need the shop
// (closed shutter, bags not ready, farmer unavailable, bags coming back);
// on the offer stage the trip is not theirs yet, and once done/closed
// there is nothing to coordinate. No known number = no button, never a
// dead tap.
const CALL_SHOP_STAGES: readonly TripStage[] = ['toShop', 'bags', 'handover', 'returning'];

export function canCallShop(shopPhone: string | undefined, stage: TripStage): boolean {
  return Boolean(shopPhone?.trim()) && CALL_SHOP_STAGES.includes(stage);
}
