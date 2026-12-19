import { openStoreListing, storeUrls } from './store-link';

describe('storeUrls', () => {
  it('builds market + web Play Store URLs from the package id', () => {
    expect(storeUrls('in.rythulink.farmer')).toEqual({
      marketUrl: 'market://details?id=in.rythulink.farmer',
      webUrl: 'https://play.google.com/store/apps/details?id=in.rythulink.farmer',
    });
    expect(storeUrls('in.rythulink.shop').webUrl)
      .toBe('https://play.google.com/store/apps/details?id=in.rythulink.shop');
    expect(storeUrls('in.rythulink.delivery').marketUrl)
      .toBe('market://details?id=in.rythulink.delivery');
  });

  it('trims and URL-encodes the package id', () => {
    expect(storeUrls('  in.rythulink.farmer ')).toEqual(storeUrls('in.rythulink.farmer'));
    expect(storeUrls('a b&c').marketUrl).toBe('market://details?id=a%20b%26c');
  });
});

describe('openStoreListing', () => {
  it('opens market:// first on Android', async () => {
    const openURL = jest.fn(async (_url: string) => undefined);
    await expect(openStoreListing('in.rythulink.farmer', 'android', openURL)).resolves.toBe(true);
    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith('market://details?id=in.rythulink.farmer');
  });

  it('falls back to the web listing when market:// cannot open', async () => {
    const openURL = jest.fn(async (url: string) => {
      if (url.startsWith('market://')) throw new Error('No activity found');
      return undefined;
    });
    await expect(openStoreListing('in.rythulink.shop', 'android', openURL)).resolves.toBe(true);
    expect(openURL.mock.calls.map((c) => c[0])).toEqual([
      'market://details?id=in.rythulink.shop',
      'https://play.google.com/store/apps/details?id=in.rythulink.shop',
    ]);
  });

  it('opens the web listing directly on web and iOS', async () => {
    for (const platform of ['web', 'ios']) {
      const openURL = jest.fn(async (_url: string) => undefined);
      await expect(openStoreListing('in.rythulink.delivery', platform, openURL)).resolves.toBe(true);
      expect(openURL).toHaveBeenCalledTimes(1);
      expect(openURL).toHaveBeenCalledWith(
        'https://play.google.com/store/apps/details?id=in.rythulink.delivery',
      );
    }
  });

  it('never throws when every attempt fails or the package id is empty', async () => {
    const openURL = jest.fn(async (_url: string) => { throw new Error('nope'); });
    await expect(openStoreListing('in.rythulink.farmer', 'android', openURL)).resolves.toBe(false);
    expect(openURL).toHaveBeenCalledTimes(2);
    await expect(openStoreListing('  ', 'android', openURL)).resolves.toBe(false);
    expect(openURL).toHaveBeenCalledTimes(2); // empty id: no further attempts
  });
});
