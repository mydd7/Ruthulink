// Contact mobile for delivery calls (#269). A farmer who signed in with
// Google has no phone on the account, so before a delivery order the
// checkout asks for one; the server saves it and gives it to the driver.
import { isValidIndianPhone, normaliseIndianPhone } from '@rythulink/api';

/** Ask only a logged-in farmer with no login phone, and only for delivery. */
export function needsContactPhone(s: { loggedIn: boolean; phone: string }, fulfilment: string): boolean {
  return s.loggedIn && !s.phone && fulfilment === 'delivery';
}

/** The number the driver will call, or '' if none yet. */
export function driverCallNumber(s: { phone: string; contactPhone: string }): string {
  return s.phone || s.contactPhone;
}

/** Field value ready to send, or null while it isn't a valid mobile. */
export function contactPhoneToSend(input: string): string | null {
  return isValidIndianPhone(input) ? normaliseIndianPhone(input) : null;
}
