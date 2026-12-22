import { shopPhoneDraft } from './profile-phone';

// #450: Profile showed the shop phone read-only, so an owner whose shop
// had no phone (Google register) or an old number could never fix the
// number farmers call. The draft helper decides dirty/valid/blocking.
describe('shopPhoneDraft (#450)', () => {
  it('adding a phone where the shop had none is a valid change', () => {
    const s = shopPhoneDraft('', '98765 43210');
    expect(s).toEqual({ normalised: '9876543210', valid: true, dirty: true, blocksSave: false });
  });

  it('retyping the same number with a +91 prefix is not a change', () => {
    const s = shopPhoneDraft('9876543210', '+91 98765 43210');
    expect(s.dirty).toBe(false);
    expect(s.blocksSave).toBe(false);
  });

  it('clearing an existing phone blocks save (never blank it)', () => {
    const s = shopPhoneDraft('9876543210', '');
    expect(s.dirty).toBe(true);
    expect(s.valid).toBe(false);
    expect(s.blocksSave).toBe(true);
  });

  it('an invalid typed number blocks save', () => {
    expect(shopPhoneDraft('', '1234567890').blocksSave).toBe(true);
    expect(shopPhoneDraft('9876543210', '98765').blocksSave).toBe(true);
  });

  it('an untouched empty phone does not block a UPI/hours-only save', () => {
    const s = shopPhoneDraft('', '');
    expect(s.dirty).toBe(false);
    expect(s.blocksSave).toBe(false);
  });
});
