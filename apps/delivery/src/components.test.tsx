import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { demoOrders } from '@rythulink/api';
import { AddressFlagCard, BatchCard, PriorAddressNotice, TripCard } from './components';
import { offerBatches } from './lib';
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

describe('unknown trip weight (#514)', () => {
  const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;
  const unknown = { ...offer, items: offer.items.map((i) => ({ ...i, weightKg: 0 })) };

  it('TripCard omits the kg badge when weight is unknown, keeps bags', async () => {
    await render(<ThemeProvider accent="delivery"><TripCard order={unknown} /></ThemeProvider>);
    expect(screen.queryByText(/^0 kg$/)).toBeNull();
    expect(screen.getByText(/bags/)).toBeTruthy();
  });

  it('TripCard still shows known weight', async () => {
    await render(<ThemeProvider accent="delivery"><TripCard order={offer} /></ThemeProvider>);
    expect(screen.getByText(/^\d+ kg$/)).toBeTruthy();
  });

  it('BatchCard omits batch kg and accept-all when weight unknown', async () => {
    const pair = [{ ...unknown, id: 'u1', remainingCapacityKg: 1000 }, { ...unknown, id: 'u2', remainingCapacityKg: 1000 }];
    await render(<ThemeProvider accent="delivery"><BatchCard batch={offerBatches(pair)[0]!} onAcceptAll={() => {}} /></ThemeProvider>);
    expect(screen.queryByText(/0 kg/)).toBeNull();
    expect(screen.queryByText('Accept all 2')).toBeNull();
    expect(screen.queryByText(/Too heavy/)).toBeNull();
  });
});

describe('delivery BatchCard (#41)', () => {
  const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;
  const pair = [{ ...offer, id: 'b1', remainingCapacityKg: 1000 }, { ...offer, id: 'b2', remainingCapacityKg: 1000 }];

  it('offers one button when the orders fit together', async () => {
    const onAcceptAll = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <BatchCard batch={offerBatches(pair)[0]!} onAcceptAll={onAcceptAll} />
      </ThemeProvider>,
    );
    expect(screen.getByText(`2 orders from ${offer.shopName}`)).toBeTruthy();
    fireEvent.press(screen.getByText('Accept all 2'));
    expect(onAcceptAll).toHaveBeenCalledTimes(1);
  });

  it('explains when the orders are too heavy together', async () => {
    const heavy = pair.map((o) => ({ ...o, remainingCapacityKg: 10 }));
    await render(
      <ThemeProvider accent="delivery">
        <BatchCard batch={offerBatches(heavy)[0]!} onAcceptAll={() => {}} />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Accept all 2')).toBeNull();
    expect(screen.getByText(/Too heavy to carry together/)).toBeTruthy();
  });
});

describe('hard-to-reach address (#48)', () => {
  const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;

  it('shows the note an earlier driver left', async () => {
    await render(
      <ThemeProvider accent="delivery">
        <PriorAddressNotice order={{ ...offer, priorAddressFlag: { kind: 'narrow_road', note: 'Lane after the temple' } }} />
      </ThemeProvider>,
    );
    expect(screen.getByText('A driver noted last time: Road too narrow for the vehicle: Lane after the temple')).toBeTruthy();
  });

  it('saves a reason and note only once a reason is picked', async () => {
    const onSave = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <AddressFlagCard order={offer} onSave={onSave} />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByText('Save for the next driver'));
    expect(onSave).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByText('Hard to find')); });
    await act(async () => { fireEvent.press(screen.getByText('Save for the next driver')); });
    expect(onSave).toHaveBeenCalledWith('hard_to_find', '');
  });
});
