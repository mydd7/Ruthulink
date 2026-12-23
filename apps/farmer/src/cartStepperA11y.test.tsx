import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@rythulink/ui';
import Cart from '../app/cart';
import { useFarmer } from './store';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@rythulink/api', () => ({
  DEMO_MODE: false,
  demoProducts: [],
  demoOrders: [],
  rupees: (paise: number) => String(paise / 100),
  useCatalogue: (sel: (s: { products: null }) => unknown) => sel({ products: null }),
}));

const line = (productId: string, productName: string, qty: number) => ({
  productId, productName, qty, pricePaise: 10000, weightKg: 25, subsidised: false,
});

// #640: with several products in the cart, identical generic
// "Decrease quantity" / "Increase quantity" stepper buttons give a
// screen-reader farmer no way to tell which product a tap changes.
describe('cart stepper accessibility labels (#640)', () => {
  beforeEach(() => {
    const s = useFarmer.getState();
    s.clearCart();
    s.addToCart('s1', 'Shop 1', line('p1', 'Neem Cake 25kg', 2));
    useFarmer.getState().addToCart('s1', 'Shop 1', line('p2', 'DAP 50kg', 3));
  });

  it('names the product on each line stepper button and value', async () => {
    await render(
      <SafeAreaProvider initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}>
        <ThemeProvider accent="farmer">
          <Cart />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    expect(screen.getByLabelText('Decrease quantity · Neem Cake 25kg')).toBeTruthy();
    expect(screen.getByLabelText('Increase quantity · Neem Cake 25kg')).toBeTruthy();
    expect(screen.getByLabelText('Decrease quantity · DAP 50kg')).toBeTruthy();
    expect(screen.getByLabelText('Increase quantity · DAP 50kg')).toBeTruthy();
    expect(screen.getByLabelText('Quantity · Neem Cake 25kg: 2')).toBeTruthy();
    expect(screen.getByLabelText('Quantity · DAP 50kg: 3')).toBeTruthy();
    // No bare generic stepper buttons remain on the cart.
    expect(screen.queryByLabelText('Decrease quantity')).toBeNull();
    expect(screen.queryByLabelText('Increase quantity')).toBeNull();
  });
});
