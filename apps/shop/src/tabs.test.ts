import { SHOP_TABS, TAB_ROUTES } from './tabs';

describe('shop tabs (#577)', () => {
  it('gives History its own tab so the pill cannot park under Home', () => {
    const history = SHOP_TABS.find((tab) => tab.key === '/history');
    expect(history).toBeDefined();
    expect(history?.labelKey).toBe('history');
  });

  it('every route that shows the tab bar has a matching tab', () => {
    for (const route of TAB_ROUTES) {
      expect(SHOP_TABS.some((tab) => tab.key === route)).toBe(true);
    }
    expect(new Set(SHOP_TABS.map((tab) => tab.key)).size).toBe(SHOP_TABS.length);
  });
});
