import { checkoutActionDisabled } from './checkoutAction';

const base = {
  sending: false, cartLength: 1, shopId: 'shop-1', loggedIn: false,
  fulfilment: 'delivery' as const, address: '', askContact: false,
  contactToSend: null as string | null,
};

describe('checkoutActionDisabled (#299)', () => {
  it('guest can tap Log in to order before typing a delivery address', () => {
    expect(checkoutActionDisabled(base)).toBe(false);
  });

  it('guest is not blocked by a missing contact phone either', () => {
    expect(checkoutActionDisabled({ ...base, askContact: true })).toBe(false);
  });

  it('logged-in delivery still needs an address', () => {
    expect(checkoutActionDisabled({ ...base, loggedIn: true })).toBe(true);
    expect(checkoutActionDisabled({ ...base, loggedIn: true, address: '  Main road ' })).toBe(false);
  });

  it('logged-in pickup does not need an address', () => {
    expect(checkoutActionDisabled({ ...base, loggedIn: true, fulfilment: 'pickup' })).toBe(false);
  });

  it('logged-in delivery still needs the contact phone when asked', () => {
    const s = { ...base, loggedIn: true, address: 'Main road', askContact: true };
    expect(checkoutActionDisabled(s)).toBe(true);
    expect(checkoutActionDisabled({ ...s, contactToSend: '98XXXXXXXX' })).toBe(false);
  });

  it('sending, empty cart and missing shop always disable', () => {
    expect(checkoutActionDisabled({ ...base, sending: true })).toBe(true);
    expect(checkoutActionDisabled({ ...base, cartLength: 0 })).toBe(true);
    expect(checkoutActionDisabled({ ...base, shopId: '' })).toBe(true);
  });
});
