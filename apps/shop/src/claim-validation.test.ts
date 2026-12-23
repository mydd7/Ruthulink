import { claimPhoneValid, claimSubmitErrorKey } from './claim-validation';

describe('claimPhoneValid (#534)', () => {
  it('empty phone is allowed (optional, backend falls back to account phone)', () => {
    expect(claimPhoneValid('')).toBe(true);
    expect(claimPhoneValid('   ')).toBe(true);
  });

  it('accepts a real 10-digit mobile, with +91 / 0 prefixes', () => {
    expect(claimPhoneValid('9876543210')).toBe(true);
    expect(claimPhoneValid('+919876543210')).toBe(true);
    expect(claimPhoneValid('09876543210')).toBe(true);
  });

  it('rejects partial or non-mobile numbers the backend would 422', () => {
    expect(claimPhoneValid('98765')).toBe(false);
    expect(claimPhoneValid('1234567890')).toBe(false);
    expect(claimPhoneValid('5876543210')).toBe(false);
    expect(claimPhoneValid('+91')).toBe(false);
  });
});

describe('claimSubmitErrorKey (#534)', () => {
  it('409 is the already-claimed conflict', () => {
    expect(claimSubmitErrorKey(409, 'This shop has already been claimed')).toBe('claimConflict');
  });

  it('only an actually-expired 422 says licence expired', () => {
    expect(claimSubmitErrorKey(422, 'Authorisation has expired; renew it before claiming'))
      .toBe('licenceExpired');
  });

  it('a phone 422 is never mislabelled licence expired', () => {
    expect(claimSubmitErrorKey(422, 'Invalid shop phone number')).toBe('errorGeneric');
    expect(claimSubmitErrorKey(422, undefined)).toBe('errorGeneric');
    expect(claimSubmitErrorKey(500, 'boom')).toBe('errorGeneric');
  });
});
