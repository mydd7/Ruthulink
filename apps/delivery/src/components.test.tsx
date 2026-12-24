import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { demoOrders } from '@rythulink/api';
import { AddressFlagCard, BatchCard, HandBackCard, PriorAddressNotice, ReportConfirmCard, TripCard } from './components';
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

  it('does not claim earnings on a cancelled trip (#542)', async () => {
    const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;
    await render(
      <ThemeProvider accent="delivery">
        <TripCard order={{ ...offer, state: 'cancelled' }} />
      </ThemeProvider>,
    );
    expect(screen.queryByText(/You earn/)).toBeNull();
    expect(screen.getByText('Delivery fee ₹150')).toBeTruthy();
  });

  it('announces shop, village, state, bags and fee as one labelled button (#579)', async () => {
    const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;
    const onPress = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <TripCard order={offer} onPress={onPress} />
      </ThemeProvider>,
    );
    const card = screen.getByRole('button', {
      name: `${offer.shopName}, Village: ${offer.villageName}, Finding a driver, `
        + `${offer.items.reduce((n, i) => n + i.qty, 0)} bags, You earn ₹150`,
    });
    fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('labels trip distance shop-to-village, not km away from the driver (#734)', async () => {
    const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;
    await render(
      <ThemeProvider accent="delivery">
        <TripCard order={{ ...offer, distanceKm: 6.2 }} onPress={() => {}} />
      </ThemeProvider>,
    );
    // distanceKm is shop -> drop/village centre (backend order_out), so
    // "6.2 km away" would mislead the driver about the hop to the shop.
    expect(screen.getByText('Shop to village: 6.2 km')).toBeTruthy();
    expect(screen.queryByText('6.2 km away')).toBeNull();
    expect(screen.getByRole('button', { name: /Shop to village: 6\.2 km/ })).toBeTruthy();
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

  it('BatchCard omits batch kg and accept-all when weight unknown, and says why (#661)', async () => {
    const pair = [{ ...unknown, id: 'u1', remainingCapacityKg: 1000 }, { ...unknown, id: 'u2', remainingCapacityKg: 1000 }];
    await render(<ThemeProvider accent="delivery"><BatchCard batch={offerBatches(pair)[0]!} onAcceptAll={() => {}} /></ThemeProvider>);
    expect(screen.queryByText(/0 kg/)).toBeNull();
    expect(screen.queryByText('Accept all 2')).toBeNull();
    expect(screen.queryByText(/Too heavy/)).toBeNull();
    // #661: no silent dead end — explain and point at one-by-one accept.
    expect(screen.getByText(/Weight is not known yet/)).toBeTruthy();
    expect(screen.getByText(/accept them one at a time/)).toBeTruthy();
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

  it('shows the total fee for the batch (#555)', async () => {
    const priced = [
      { ...offer, id: 'b1', remainingCapacityKg: 1000, deliveryFeePaise: 15000 },
      { ...offer, id: 'b2', remainingCapacityKg: 1000, deliveryFeePaise: 20000 },
    ];
    await render(
      <ThemeProvider accent="delivery">
        <BatchCard batch={offerBatches(priced)[0]!} onAcceptAll={() => {}} />
      </ThemeProvider>,
    );
    expect(screen.getByText('You earn ₹350')).toBeTruthy();
  });

  it('does not claim too heavy when free vehicle space is unknown (#661)', async () => {
    // Weight known, but the server sent no remainingCapacityKg and there is
    // no demo fallback: space is unknown, not established as too small.
    const noSpace = [{ ...offer, id: 'b1', remainingCapacityKg: undefined }, { ...offer, id: 'b2', remainingCapacityKg: undefined }];
    await render(
      <ThemeProvider accent="delivery">
        <BatchCard batch={offerBatches(noSpace)[0]!} onAcceptAll={() => {}} />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Accept all 2')).toBeNull();
    expect(screen.queryByText(/Too heavy/)).toBeNull();
    expect(screen.getByText(/Vehicle space is not known yet/)).toBeTruthy();
    expect(screen.getByText(/accept them one at a time/)).toBeTruthy();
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

  it('shows the saved reason and note on revisit, so re-saving cannot wipe the note (#484)', async () => {
    const onSave = jest.fn();
    const saved = { ...offer, addressFlag: 'narrow_road', addressFlagNote: 'Lane after the temple' };
    await render(
      <ThemeProvider accent="delivery">
        <AddressFlagCard order={saved} onSave={onSave} />
      </ThemeProvider>,
    );
    // The saved note is visible/editable, not a blank field.
    expect(screen.getByDisplayValue('Lane after the temple')).toBeTruthy();
    // Save is enabled with the saved reason: a note-only edit needs no re-tap.
    await act(async () => {
      fireEvent.changeText(screen.getByDisplayValue('Lane after the temple'), 'Lane after the temple, gate on the left');
    });
    await act(async () => { fireEvent.press(screen.getByText('Save for the next driver')); });
    expect(onSave).toHaveBeenCalledWith('narrow_road', 'Lane after the temple, gate on the left');
  });

  it('re-saving untouched sends the existing note, and clearing it sends empty (#484)', async () => {
    const onSave = jest.fn();
    const saved = { ...offer, addressFlag: 'hard_to_find', addressFlagNote: 'Ask at the tea stall' };
    await render(
      <ThemeProvider accent="delivery">
        <AddressFlagCard order={saved} onSave={onSave} />
      </ThemeProvider>,
    );
    await act(async () => { fireEvent.press(screen.getByText('Save for the next driver')); });
    expect(onSave).toHaveBeenCalledWith('hard_to_find', 'Ask at the tea stall');
    await act(async () => { fireEvent.changeText(screen.getByDisplayValue('Ask at the tea stall'), ''); });
    await act(async () => { fireEvent.press(screen.getByText('Save for the next driver')); });
    expect(onSave).toHaveBeenLastCalledWith('hard_to_find', '');
  });
});

describe('report confirmation (#502)', () => {
  it('names the problem and sends nothing on Cancel', async () => {
    const onConfirm = jest.fn(); const onCancel = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <ReportConfirmCard kind="damage" onConfirm={onConfirm} onCancel={onCancel} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Report damage')).toBeTruthy();
    expect(screen.getByText(/shop and the farmer will be told/)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Cancel')); });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('sends only from the explicit Send report button', async () => {
    const onConfirm = jest.fn(); const onCancel = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <ReportConfirmCard kind="breakdown" onConfirm={onConfirm} onCancel={onCancel} />
      </ThemeProvider>,
    );
    expect(screen.getByText('My vehicle broke down')).toBeTruthy();
    fireEvent.press(screen.getByText('Send report'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe('hand-back confirmation (#597)', () => {
  it('a reason chip only selects — nothing is sent until confirm', async () => {
    const onConfirm = jest.fn(); const onCancel = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <HandBackCard onConfirm={onConfirm} onCancel={onCancel} />
      </ThemeProvider>,
    );
    expect(screen.getByText(/trip will go to another driver/)).toBeTruthy();
    // Confirm is disabled before a reason is picked.
    await act(async () => { fireEvent.press(screen.getByText('Hand back trip')); });
    expect(onConfirm).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByText('Vehicle broke down')); });
    expect(onConfirm).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByText('Hand back trip')); });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith('breakdown');
  });

  it('changing the selected reason sends the last pick, Cancel sends nothing', async () => {
    const onConfirm = jest.fn(); const onCancel = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <HandBackCard onConfirm={onConfirm} onCancel={onCancel} />
      </ThemeProvider>,
    );
    await act(async () => { fireEvent.press(screen.getByText('Too far')); });
    await act(async () => { fireEvent.press(screen.getByText('Shop closed')); });
    await act(async () => { fireEvent.press(screen.getByText('Cancel')); });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByText('Hand back trip')); });
    expect(onConfirm).toHaveBeenCalledWith('shop closed');
  });
});

describe('accept in flight (#679)', () => {
  const offer = demoOrders.find((o) => o.state === 'awaiting_driver')!;
  const pair = [{ ...offer, id: 'b1', remainingCapacityKg: 1000 }, { ...offer, id: 'b2', remainingCapacityKg: 1000 }];

  it('BatchCard shows loading and cannot be tapped again while its batch is accepting', async () => {
    const onAcceptAll = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <BatchCard batch={offerBatches(pair)[0]!} onAcceptAll={onAcceptAll} acceptBusy accepting />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Accept all 2')).toBeNull();
    fireEvent.press(screen.getByText('Loading…'));
    expect(onAcceptAll).not.toHaveBeenCalled();
  });

  it('BatchCard accept-all is disabled (not loading) while another accept is in flight', async () => {
    const onAcceptAll = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <BatchCard batch={offerBatches(pair)[0]!} onAcceptAll={onAcceptAll} acceptBusy />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByText('Accept all 2'));
    expect(onAcceptAll).not.toHaveBeenCalled();
  });

  it('TripCard shows loading and cannot be tapped again while this trip is accepting', async () => {
    const onAccept = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <TripCard order={offer} onAccept={onAccept} acceptBusy accepting />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Accept trip')).toBeNull();
    fireEvent.press(screen.getByText('Loading…'));
    expect(onAccept).not.toHaveBeenCalled();
  });

  it('TripCard accept is disabled (not loading) while another accept is in flight', async () => {
    const onAccept = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <TripCard order={offer} onAccept={onAccept} acceptBusy />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByText('Accept trip'));
    expect(onAccept).not.toHaveBeenCalled();
  });

  it('too-heavy label still wins over the loading label', async () => {
    const onAccept = jest.fn();
    await render(
      <ThemeProvider accent="delivery">
        <TripCard order={{ ...offer, capacityFits: false }} onAccept={onAccept} acceptBusy accepting />
      </ThemeProvider>,
    );
    expect(screen.getAllByText(/Too heavy for your vehicle/).length).toBeGreaterThan(0);
    expect(screen.queryByText('Loading…')).toBeNull();
  });
});
