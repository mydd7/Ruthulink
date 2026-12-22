import {
  useFarmer, cartLineDisplayName, cartTotalPaise,
  cartLineWeightKg, knownCartWeightKg, type CartLine,
} from './store';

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

describe('cart qty capped by shop stock (#428)', () => {
  it('addToCart/setQty never exceed known stockQty; unknown keeps 50', () => {
    const s = useFarmer.getState();
    s.clearCart();
    s.addToCart('shop1', 'Shop', {
      productId: 'p1', productName: 'DAP', qty: 3, pricePaise: 100, weightKg: 50,
      subsidised: false, stockQty: 3,
    });
    // Re-adding must not push past the 3 bags the shop actually has.
    useFarmer.getState().addToCart('shop1', 'Shop', {
      productId: 'p1', productName: 'DAP', qty: 2, pricePaise: 100, weightKg: 50,
      subsidised: false, stockQty: 3,
    });
    expect(useFarmer.getState().cart[0]!.qty).toBe(3);
    // Cart stepper path.
    useFarmer.getState().setQty('p1', 50);
    expect(useFarmer.getState().cart[0]!.qty).toBe(3);
    // Old saved cart line without stockQty: 50 cap unchanged.
    useFarmer.getState().addToCart('shop1', 'Shop', {
      productId: 'p2', productName: 'Neem', qty: 1, pricePaise: 100, weightKg: 25, subsidised: false,
    });
    useFarmer.getState().setQty('p2', 99);
    expect(useFarmer.getState().cart.find((l) => l.productId === 'p2')!.qty).toBe(50);
  });
});

describe('cart remove undo (#347)', () => {
  const line = (productId: string) => ({
    productId, productName: productId, qty: 1, pricePaise: 100, weightKg: 25, subsidised: false,
  });

  it('restores a removed line at its original position', () => {
    const s = useFarmer.getState();
    s.clearCart();
    s.addToCart('s1', 'Shop 1', line('p1'));
    useFarmer.getState().addToCart('s1', 'Shop 1', line('p2'));
    useFarmer.getState().addToCart('s1', 'Shop 1', line('p3'));
    useFarmer.getState().setQty('p2', 0);
    expect(useFarmer.getState().cart.map((l) => l.productId)).toEqual(['p1', 'p3']);
    const ok = useFarmer.getState().restoreCartLine('s1', 'Shop 1', line('p2'), 1);
    expect(ok).toBe(true);
    expect(useFarmer.getState().cart.map((l) => l.productId)).toEqual(['p1', 'p2', 'p3']);
  });

  it('restores the shop when the removed line was the last one', () => {
    const s = useFarmer.getState();
    s.clearCart();
    s.addToCart('s1', 'Shop 1', line('p1'));
    useFarmer.getState().setQty('p1', 0);
    expect(useFarmer.getState().cartShopId).toBeNull();
    const ok = useFarmer.getState().restoreCartLine('s1', 'Shop 1', line('p1'), 0);
    expect(ok).toBe(true);
    expect(useFarmer.getState().cartShopId).toBe('s1');
    expect(useFarmer.getState().cartShopName).toBe('Shop 1');
    expect(useFarmer.getState().cart).toHaveLength(1);
  });

  it('never clobbers a cart that moved to a different shop', () => {
    const s = useFarmer.getState();
    s.clearCart();
    s.addToCart('s1', 'Shop 1', line('p1'));
    useFarmer.getState().setQty('p1', 0);
    useFarmer.getState().addToCart('s2', 'Shop 2', line('p9'));
    const ok = useFarmer.getState().restoreCartLine('s1', 'Shop 1', line('p1'), 0);
    expect(ok).toBe(false);
    expect(useFarmer.getState().cartShopId).toBe('s2');
    expect(useFarmer.getState().cart.map((l) => l.productId)).toEqual(['p9']);
  });
});

describe('cart weight honesty (#512)', () => {
  const line = (weightKg: number, qty = 1): CartLine => ({
    productId: `p-${weightKg}-${qty}`, productName: 'X', qty,
    pricePaise: 100, weightKg, subsidised: false,
  });

  it('line weight is qty × weightKg only when the pack weight is known', () => {
    expect(cartLineWeightKg(line(25, 2))).toBe(50);
    // Unknown pack weight (catalogue default 0) must never render as "0 kg".
    expect(cartLineWeightKg(line(0, 2))).toBeNull();
    expect(cartLineWeightKg(line(Number.NaN))).toBeNull();
    expect(cartLineWeightKg(line(-5))).toBeNull();
  });

  it('total weight only when every line is known — never a partial sum', () => {
    expect(knownCartWeightKg([line(50, 2), line(25)])).toBe(125);
    expect(knownCartWeightKg([line(0, 2)])).toBeNull();
    expect(knownCartWeightKg([line(50), line(0)])).toBeNull();
    expect(knownCartWeightKg([])).toBeNull();
  });
});
