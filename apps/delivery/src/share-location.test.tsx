import React from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@rythulink/ui';
import type { Order } from '@rythulink/api';
import { ShareLocationCard } from './components';
import { useShareTripLocation } from './location';

describe('share-location busy state (#699)', () => {
  it('button is tappable when idle and disabled with the loading label while asking', async () => {
    const onShare = jest.fn();
    const { rerender } = await render(
      <ThemeProvider accent="delivery">
        <ShareLocationCard onShare={onShare} />
      </ThemeProvider>,
    );
    await act(async () => { fireEvent.press(screen.getByText('Share my location')); });
    expect(onShare).toHaveBeenCalledTimes(1);

    await rerender(
      <ThemeProvider accent="delivery">
        <ShareLocationCard busy onShare={onShare} />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Share my location')).toBeNull();
    await act(async () => { fireEvent.press(screen.getByText('Loading…')); });
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  it('enable() ignores repeat taps while the permission prompt is in flight', async () => {
    let resolveAsk: (ok: boolean) => void = () => undefined;
    const ask = jest.fn(() => new Promise<boolean>((resolve) => { resolveAsk = resolve; }));
    const order = { id: 'o1', state: 'paid', driverName: 'Ravi' } as unknown as Order;
    function Probe() {
      const location = useShareTripLocation(order, ask);
      return (
        <Pressable onPress={() => { void location.enable(); }}>
          <Text>{location.asking ? 'asking' : 'idle'}</Text>
        </Pressable>
      );
    }
    await render(<Probe />);
    await act(async () => { fireEvent.press(screen.getByText('idle')); });
    expect(screen.getByText('asking')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('asking')); });
    expect(ask).toHaveBeenCalledTimes(1);
    // Denied: busy clears so the driver can try again.
    await act(async () => { resolveAsk(false); });
    expect(screen.getByText('idle')).toBeTruthy();
  });
});
