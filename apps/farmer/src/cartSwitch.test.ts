import { readFileSync } from 'fs';
import { join } from 'path';
import { cartSwitchClears, type CartLine } from './store';

// #452: adding from a different shop silently cleared the whole cart.
// The confirm dialog must trigger exactly when an add would drop
// existing lines — never for an empty cart or a same-shop add.
const line: CartLine = {
  productId: 'p1', productName: 'DAP 50kg', qty: 1,
  pricePaise: 135000, weightKg: 50, subsidised: false,
};

describe('cart shop-switch confirm (#452)', () => {
  it('needs confirm only when items from another shop would be cleared', () => {
    expect(cartSwitchClears({ cart: [line], cartShopId: 's1' }, 's2')).toBe(true);
    expect(cartSwitchClears({ cart: [line], cartShopId: 's1' }, 's1')).toBe(false);
    expect(cartSwitchClears({ cart: [], cartShopId: null }, 's2')).toBe(false);
    expect(cartSwitchClears({ cart: [], cartShopId: 's1' }, 's2')).toBe(false);
    expect(cartSwitchClears({ cart: [line], cartShopId: null }, 's2')).toBe(false);
  });

  it('every add site goes through the confirm, none calls addToCart directly', () => {
    const sites = [
      join(__dirname, '..', 'app', 'product', '[id].tsx'),
      join(__dirname, '..', 'app', 'home.tsx'),
      join(__dirname, 'ProductGrid.tsx'),
    ];
    for (const site of sites) {
      const src = readFileSync(site, 'utf8');
      expect(src).toContain('useCartSwitchConfirm');
      expect(src).not.toMatch(/addToCart\(/);
    }
  });
});
