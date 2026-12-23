// Pickup-code completeness for shop handover (#486).
//
// Codes are always 4 digits, and the backend counts every wrong collect
// code toward a 5-failures-in-15-minutes lockout per order. A half-typed
// code can never be right, so it must be stopped on the phone — never
// sent to burn one of those attempts and lock a genuine handover with
// the farmer/driver standing at the counter.

export const PICKUP_CODE_LENGTH = 4;

/** True only for exactly 4 digits (leading zeros are real codes). */
export function isCompletePickupCode(code: string): boolean {
  return new RegExp(`^\\d{${PICKUP_CODE_LENGTH}}$`).test(code);
}
