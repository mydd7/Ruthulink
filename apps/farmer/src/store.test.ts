import { useFarmer, cartTotalPaise } from './store';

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
