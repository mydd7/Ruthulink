import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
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

const line = (productId: string, productName: string) => ({
  productId, productName, qty: 1, pricePaise: 10000, weightKg: 25, subsidised: false,
});

// #545: removing a second cart line must not destroy the first line's Undo.
describe('cart remove undo stack (#545)', () => {
  beforeEach(() => {
    const s = useFarmer.getState();
    s.clearCart();
    s.addToCart('s1', 'Shop 1', line('p1', 'Neem Cake 25kg'));
    useFarmer.getState().addToCart('s1', 'Shop 1', line('p2', 'Vermicompost 25kg'));
    useFarmer.getState().addToCart('s1', 'Shop 1', line('p3', 'DAP 50kg'));
  });

  it('keeps an Undo card for each of two removed lines and restores both', async () => {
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
    // Step the first two lines (qty 1 each) down to zero, one after another.
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Decrease quantity · Neem Cake 25kg'));
    });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Decrease quantity · Vermicompost 25kg'));
    });
    expect(useFarmer.getState().cart.map((l) => l.productId)).toEqual(['p3']);
    // Both removals are still undoable — the second did not overwrite the first.
    expect(screen.getByText('Neem Cake 25kg removed from cart')).toBeTruthy();
    expect(screen.getByText('Vermicompost 25kg removed from cart')).toBeTruthy();
    const undoButtons = screen.getAllByLabelText('Undo — put it back');
    expect(undoButtons).toHaveLength(2);
    await act(async () => { fireEvent.press(undoButtons[0]!); });
    await act(async () => {
      fireEvent.press(screen.getAllByLabelText('Undo — put it back')[0]!);
    });
    expect(useFarmer.getState().cart.map((l) => l.productId).sort())
      .toEqual(['p1', 'p2', 'p3']);
    expect(screen.queryByText(/removed from cart/)).toBeNull();
  });
});
