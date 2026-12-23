import { claimFieldErrors } from './claim-form';

describe('claimFieldErrors (#553)', () => {
  it('shows no error for untouched empty fields', () => {
    expect(claimFieldErrors('', '')).toEqual({});
    expect(claimFieldErrors('  ', ' ')).toEqual({});
  });

  it('flags a typed licence number that is too short', () => {
    expect(claimFieldErrors('AB', 'shop@okbank'))
      .toEqual({ authorisationNo: 'requiredField' });
    expect(claimFieldErrors(' A ', 'shop@okbank'))
      .toEqual({ authorisationNo: 'requiredField' });
  });

  it('flags a typed UPI ID that does not match the pattern', () => {
    for (const bad of ['shop@okhdfc1', 's@paytm', 'shopokbank', 'shop@', '@okbank']) {
      expect(claimFieldErrors('TS-1234', bad)).toEqual({ upiId: 'upiInvalid' });
    }
  });

  it('flags both fields when both are wrong', () => {
    expect(claimFieldErrors('AB', 'nope'))
      .toEqual({ authorisationNo: 'requiredField', upiId: 'upiInvalid' });
  });

  it('shows no error for valid values, ignoring surrounding spaces', () => {
    expect(claimFieldErrors('TS-1234', 'shop@okbank')).toEqual({});
    expect(claimFieldErrors(' TS-1234 ', ' shop.name@okhdfc ')).toEqual({});
  });
});
