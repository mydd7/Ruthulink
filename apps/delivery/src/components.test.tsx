import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { demoOrders } from '@rythulink/api';
import { TripCard } from './components';
import { useDelivery } from './store';

describe('delivery TripCard', () => {
  it('renders shop, village and fee with providers', async () => {
    const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;
    await render(
      <ThemeProvider accent="delivery">
        <TripCard order={offer} />
      </ThemeProvider>,
    );
    expect(screen.getByText(offer.shopName)).toBeTruthy();
    expect(screen.getByText(/Demo Rampur/)).toBeTruthy();
    expect(screen.getByText('You earn ₹150')).toBeTruthy();
  });

  it('live store starts empty/offline until profile + offers load', () => {
    const state = useDelivery.getState();
    expect(state.isOnline).toBe(false);
    expect(state.orders).toEqual([]);
    // Seeding demo offers (as demo mode does) exposes trip offers.
    state.setOrders(demoOrders);
    state.setOnline(true);
    expect(useDelivery.getState().isOnline).toBe(true);
    const offers = useDelivery.getState().orders.filter(
      (o) => o.fulfilment === 'delivery'
        && (o.state === 'awaiting_driver' || o.state === 'requested'),
    );
    expect(offers.length).toBeGreaterThanOrEqual(2);
  });

  it('shows how long an offer stays open from driverDeadline (#46)', async () => {
    const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;
    const deadline = new Date(Date.now() + 12 * 60_000 - 1_000).toISOString();
    await render(
      <ThemeProvider accent="delivery">
        <TripCard order={{ ...offer, driverDeadline: deadline }} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Open for 12 more min')).toBeTruthy();
  });

  it('says an offer is closing once its deadline has passed', async () => {
    const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;
    await render(
      <ThemeProvider accent="delivery">
        <TripCard order={{ ...offer, driverDeadline: new Date(Date.now() - 60_000).toISOString() }} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Closing now')).toBeTruthy();
  });
});
