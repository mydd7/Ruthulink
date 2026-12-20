import { useFarmer, cartLineDisplayName, cartTotalPaise } from './store';

describe('farmer cart', () => {
  it('one shop per order: adding from another shop clears cart', () => {
    const s = useFarmer.getState();
    s.clearCart();
    s.addToCart('s1', 'Shop 1', { productId: 'p7', productName: 'Neem', qty: 2, pricePaise: 100, weightKg: 25, subsidised: false });
    expect(useFarmer.getState().cart).toHaveLength(1);
    useFarmer.getState().addToCart('s2', 'Shop 2', { productId: 'p8', productName: 'Vermi', qty: 1, pricePaise: 200, weightKg: 25, subsidised: false });
    expect(useFarmer.getState().cart).toHaveLength(1);
    expect(useFarmer.getState().cart[0]!.productId).toBe('p8');
    expect(cartTotalPaise(useFarmer.getState().cart)).toBe(200);
  });
});

describe('farmer cart hardening', () => {
  it('clamps qty, refreshes price on re-add, rejects invalid lines', () => {
    const s = useFarmer.getState();
    s.clearCart();
    s.addToCart('shop1', 'Shop', { productId: 'p1', productName: 'A', qty: 999, pricePaise: 100, weightKg: 1, subsidised: false });
    expect(useFarmer.getState().cart[0]!.qty).toBe(50);
    useFarmer.getState().addToCart('shop1', 'Shop', { productId: 'p1', productName: 'A', qty: 1, pricePaise: 250, weightKg: 1, subsidised: false });
    expect(useFarmer.getState().cart[0]!.pricePaise).toBe(250);
    expect(useFarmer.getState().cart[0]!.qty).toBe(50);
    useFarmer.getState().addToCart('shop1', 'Shop', { productId: 'bad', productName: 'B', qty: 1, pricePaise: 0, weightKg: 1, subsidised: false });
    expect(useFarmer.getState().cart).toHaveLength(1);
    useFarmer.getState().setQty('p1', 0);
    expect(useFarmer.getState().cart).toHaveLength(0);
    expect(useFarmer.getState().cartShopId).toBeNull();
  });
});

describe('cart line Telugu name (#325)', () => {
  it('shows Telugu name in TE, English in EN, catalogue fallback for old carts', () => {
    const line = { productName: 'Neem Cake 25kg', productNameTe: 'వేప పిండి 25 కిలోలు' };
    expect(cartLineDisplayName(line, 'te')).toBe('వేప పిండి 25 కిలోలు');
    expect(cartLineDisplayName(line, 'en')).toBe('Neem Cake 25kg');
    // Pre-fix saved cart: no productNameTe on the line, catalogue supplies it.
    expect(cartLineDisplayName({ productName: 'Neem Cake 25kg' }, 'te', 'వేప పిండి 25 కిలోలు'))
      .toBe('వేప పిండి 25 కిలోలు');
    expect(cartLineDisplayName({ productName: 'Neem Cake 25kg' }, 'te')).toBe('Neem Cake 25kg');
  });
  it('addToCart keeps productNameTe on the line', () => {
    const s = useFarmer.getState();
    s.clearCart();
    s.addToCart('s1', 'Shop', {
      productId: 'live-1', productName: 'DAP 50kg', productNameTe: 'DAP 50 కిలోలు',
      qty: 1, pricePaise: 135000, weightKg: 50, subsidised: true,
    });
    expect(useFarmer.getState().cart[0]!.productNameTe).toBe('DAP 50 కిలోలు');
  });
});
