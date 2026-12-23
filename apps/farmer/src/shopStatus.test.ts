import { shopLicenceLineKey, shopStatusBadge, shopStatusMap, showDirectoryStaleNotice } from './shopStatus';

describe('shop status badge (#341)', () => {
  it('approved shop is orderable', () => {
    expect(shopStatusBadge({ claimed: true, approved: true }))
      .toEqual({ labelKey: 'orderHere', tone: 'ok', icon: 'cart-outline' });
  });

  it('claimed but unapproved shop is joining soon, never orderable', () => {
    expect(shopStatusBadge({ claimed: true, approved: false }))
      .toEqual({ labelKey: 'joiningSoon', tone: 'amber', icon: 'clock-outline' });
  });

  it('unclaimed directory shop says not yet on RythuLink', () => {
    expect(shopStatusBadge({ claimed: false, approved: false }))
      .toEqual({ labelKey: 'notYetOnRythuLink', tone: 'neutral', icon: 'phone-outline' });
  });

  it('unknown status shows no badge — never fake status', () => {
    expect(shopStatusBadge(undefined)).toBeNull();
  });

  it('map keeps claimed/approved per shop id', () => {
    const map = shopStatusMap([
      { id: 'a', claimed: true, approved: true },
      { id: 'b', approved: false },
    ]);
    expect(map.get('a')).toEqual({ claimed: true, approved: true });
    expect(map.get('b')).toEqual({ claimed: false, approved: false });
    expect(shopStatusMap(undefined).size).toBe(0);
  });
});

describe('directory stale notice (#526 All-shops, #532 Home)', () => {
  it('warns when the live directory refresh failed', () => {
    expect(showDirectoryStaleNotice({ demoMode: false, isError: true })).toBe(true);
  });

  it('no notice after a successful refresh', () => {
    expect(showDirectoryStaleNotice({ demoMode: false, isError: false })).toBe(false);
  });

  it('demo mode never fetches, never warns', () => {
    expect(showDirectoryStaleNotice({ demoMode: true, isError: true })).toBe(false);
  });
});

describe('shop page licence line (#416)', () => {
  it('approved shop never reads licence pending', () => {
    expect(shopLicenceLineKey({ claimed: true, approved: true }, 0)).toBe('orderHere');
  });

  it('live stock rows prove approval even if directory status is unknown', () => {
    expect(shopLicenceLineKey(undefined, 3)).toBe('orderHere');
  });

  it('unapproved shop reads licence pending', () => {
    expect(shopLicenceLineKey({ claimed: false, approved: false }, 0)).toBe('licencePending');
    expect(shopLicenceLineKey({ claimed: true, approved: false }, 0)).toBe('licencePending');
  });

  it('unknown status with no stock shows nothing, never a guess', () => {
    expect(shopLicenceLineKey(undefined, 0)).toBeNull();
  });
});
