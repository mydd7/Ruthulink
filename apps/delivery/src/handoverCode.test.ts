import { cleanHandoverCode, isHandoverCode } from './lib';

// #536: the handover field said "6-digit code" though the farmer's code is
// 4 digits (only the support code is 6), and partial/non-digit entries were
// sent to the server, burning wrong-code attempts (5 = 15-minute lockout).
describe('handover code (#536)', () => {
  it('keeps digits only, capped at the 6-digit support code', () => {
    expect(cleanHandoverCode('7350')).toBe('7350');
    expect(cleanHandoverCode('73 50')).toBe('7350');
    expect(cleanHandoverCode(' 7350 ')).toBe('7350');
    expect(cleanHandoverCode('code 123456')).toBe('123456');
    expect(cleanHandoverCode('1234567')).toBe('123456');
    expect(cleanHandoverCode('')).toBe('');
  });

  it('accepts only a 4-digit farmer code or 6-digit support code', () => {
    expect(isHandoverCode('7350')).toBe(true);
    expect(isHandoverCode('123456')).toBe(true);
    expect(isHandoverCode('')).toBe(false);
    expect(isHandoverCode('7')).toBe(false);
    expect(isHandoverCode('735')).toBe(false);
    expect(isHandoverCode('73501')).toBe(false);
    expect(isHandoverCode('73a0')).toBe(false);
  });
});
