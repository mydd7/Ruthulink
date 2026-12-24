import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import { useLangStore } from '@rythulink/i18n';
import { VehicleCard } from './VehicleCard';

// #627: Profile must show the registered vehicle/capacity/licence expiry the
// system matches offers and approval against; unknown fields stay omitted.
describe('delivery VehicleCard (#627)', () => {
  afterEach(() => { useLangStore.setState({ lang: 'en' }); });

  it('shows localised type, capacity, vehicle number and licence expiry', async () => {
    await render(
      <ThemeProvider accent="delivery">
        <VehicleCard driver={{
          vehicleType: 'Mini truck', capacityKg: 750,
          vehicleNumber: 'TS29AB1234', licenceExpiry: '2030-03-31',
        }} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Vehicle type')).toBeTruthy();
    expect(screen.getByText('Mini truck')).toBeTruthy();
    expect(screen.getByText('Load capacity (kg): 750')).toBeTruthy();
    expect(screen.getByText('Vehicle number: TS29AB1234')).toBeTruthy();
    // #713: read-only card — no Register input-format hint, readable date.
    expect(screen.getByText('Licence valid until: 31 Mar 2030')).toBeTruthy();
    expect(screen.queryByText(/YYYY-MM-DD/)).toBeNull();
    expect(screen.queryByText(/2030-03-31/)).toBeNull();
  });

  it('shows the Telugu label and a localised date in TE (#713)', async () => {
    useLangStore.setState({ lang: 'te' });
    await render(
      <ThemeProvider accent="delivery">
        <VehicleCard driver={{
          vehicleType: 'Mini truck', capacityKg: 750, licenceExpiry: '2030-03-31',
        }} />
      </ThemeProvider>,
    );
    expect(screen.getByText(/లైసెన్స్ చెల్లుబాటు తేదీ:/)).toBeTruthy();
    expect(screen.queryByText(/YYYY-MM-DD/)).toBeNull();
    expect(screen.queryByText(/2030-03-31/)).toBeNull();
  });

  it('falls back to the raw value when the expiry is not a calendar date (#713)', async () => {
    await render(
      <ThemeProvider accent="delivery">
        <VehicleCard driver={{
          vehicleType: 'Mini truck', capacityKg: 750, licenceExpiry: 'not-a-date',
        }} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Licence valid until: not-a-date')).toBeTruthy();
  });

  it('omits unknown number/expiry instead of inventing them (demo driver)', async () => {
    await render(
      <ThemeProvider accent="delivery">
        <VehicleCard driver={{ vehicleType: 'Tractor trolley', capacityKg: 1000 }} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Tractor trolley')).toBeTruthy();
    expect(screen.getByText('Load capacity (kg): 1000')).toBeTruthy();
    expect(screen.queryByText(/Vehicle number/)).toBeNull();
    expect(screen.queryByText(/Licence valid until/)).toBeNull();
  });

  it('shows an unrecognised server vehicle type as-is, omits zero capacity', async () => {
    await render(
      <ThemeProvider accent="delivery">
        <VehicleCard driver={{ vehicleType: 'Bullock cart', capacityKg: 0 }} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Bullock cart')).toBeTruthy();
    expect(screen.queryByText(/Load capacity/)).toBeNull();
  });

  it('renders the Telugu labels in TE', async () => {
    useLangStore.setState({ lang: 'te' });
    await render(
      <ThemeProvider accent="delivery">
        <VehicleCard driver={{ vehicleType: 'Two-wheeler', capacityKg: 40 }} />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Vehicle type')).toBeNull();
    expect(screen.queryByText('Two-wheeler (bike)')).toBeNull();
    expect(screen.getByText(/: 40$/)).toBeTruthy();
  });
});
