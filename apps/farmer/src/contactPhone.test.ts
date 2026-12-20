import { contactPhoneToSend, driverCallNumber, needsContactPhone } from './contactPhone';

describe('contact mobile for delivery calls (#269)', () => {
  it('asks only a logged-in farmer without a login phone, only for delivery', () => {
    expect(needsContactPhone({ loggedIn: true, phone: '' }, 'delivery')).toBe(true);
    expect(needsContactPhone({ loggedIn: true, phone: '' }, 'pickup')).toBe(false);
    expect(needsContactPhone({ loggedIn: true, phone: '9000000020' }, 'delivery')).toBe(false);
    expect(needsContactPhone({ loggedIn: false, phone: '' }, 'delivery')).toBe(false);
  });

  it('prefers the login phone, then the contact mobile', () => {
    expect(driverCallNumber({ phone: '9000000020', contactPhone: '9848012345' })).toBe('9000000020');
    expect(driverCallNumber({ phone: '', contactPhone: '9848012345' })).toBe('9848012345');
    expect(driverCallNumber({ phone: '', contactPhone: '' })).toBe('');
  });

  it('sends only a valid Indian mobile, normalised', () => {
    expect(contactPhoneToSend('+91 98480 12345')).toBe('9848012345');
    expect(contactPhoneToSend('12345')).toBeNull();
    expect(contactPhoneToSend('')).toBeNull();
  });
});
