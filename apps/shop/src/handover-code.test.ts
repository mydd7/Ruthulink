import { isCompletePickupCode, PICKUP_CODE_LENGTH } from './handover-code';

describe('isCompletePickupCode (#486)', () => {
  it('pickup codes are 4 digits', () => {
    expect(PICKUP_CODE_LENGTH).toBe(4);
  });

  it('rejects empty and partial codes so they never reach the server', () => {
    // Each wrong collect code counts toward the backend's
    // 5-failures-in-15-minutes lockout, so a half-typed code must be
    // stopped on the phone, not sent.
    expect(isCompletePickupCode('')).toBe(false);
    expect(isCompletePickupCode('4')).toBe(false);
    expect(isCompletePickupCode('48')).toBe(false);
    expect(isCompletePickupCode('482')).toBe(false);
  });

  it('rejects non-digits and over-long input', () => {
    expect(isCompletePickupCode('48a1')).toBe(false);
    expect(isCompletePickupCode('48211')).toBe(false);
    expect(isCompletePickupCode(' 4821')).toBe(false);
  });

  it('accepts exactly 4 digits, including leading zeros', () => {
    expect(isCompletePickupCode('4821')).toBe(true);
    expect(isCompletePickupCode('0000')).toBe(true);
    expect(isCompletePickupCode('0123')).toBe(true);
  });
});
