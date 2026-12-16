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
