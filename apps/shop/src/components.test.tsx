import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { demoOrders } from '@rythulink/api';
import { OrderCard } from './components';
import { useShop } from './store';

describe('shop OrderCard', () => {
  it('renders farmer, items and translated state with providers', async () => {
    const order = demoOrders.find((o) => o.state === 'requested')!;
    await render(
      <ThemeProvider accent="shop">
        <OrderCard order={order} />
      </ThemeProvider>,
    );
    expect(screen.getByText(order.farmerName)).toBeTruthy();
    expect(screen.getByText('Waiting for shop')).toBeTruthy();
    expect(screen.getByText(/Vermicompost/)).toBeTruthy();
  });

  it('store accept transition updates local state', () => {
    // Live mode starts empty (orders are fetched); seed explicitly here.
    useShop.getState().setOrders(demoOrders);
    const requested = useShop.getState().orders.find((o) => o.state === 'requested')!;
    useShop.getState().updateOrder(requested.id, { state: 'awaiting_driver' });
    const updated = useShop.getState().orders.find((o) => o.id === requested.id)!;
    expect(updated.state).toBe('awaiting_driver');
  });
});
