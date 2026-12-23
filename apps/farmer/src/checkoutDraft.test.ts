import { savedCheckoutDraft, useFarmer } from './store';

// #557: landmark + delivery slot were checkout-screen useState, so leaving
// checkout (guest login redirect, back to cart) silently reset the slot to
// ASAP and blanked the landmark while the address survived. They now live
// in the farmer store next to address/fulfilment and persist with the cart.
describe('checkout draft landmark + slot (#557)', () => {
  it('store keeps landmark and slot across screens (not screen-local)', () => {
    const s = useFarmer.getState();
    s.setLandmark('Near the water tank');
    s.setDeliverySlot('evening');
    expect(useFarmer.getState().landmark).toBe('Near the water tank');
    expect(useFarmer.getState().deliverySlot).toBe('evening');
    s.setLandmark('');
    s.setDeliverySlot('asap');
  });

  it('saved draft restores landmark and slot', () => {
    expect(savedCheckoutDraft({ landmark: 'Near the temple', deliverySlot: 'morning' }))
      .toEqual({ landmark: 'Near the temple', deliverySlot: 'morning' });
  });

  it('old saved payloads without the fields still load with defaults', () => {
    expect(savedCheckoutDraft({})).toEqual({ landmark: '', deliverySlot: 'asap' });
    expect(savedCheckoutDraft(undefined)).toEqual({ landmark: '', deliverySlot: 'asap' });
  });

  it('invalid saved values fall back instead of breaking checkout', () => {
    expect(savedCheckoutDraft({ landmark: 42, deliverySlot: 'midnight' }))
      .toEqual({ landmark: '', deliverySlot: 'asap' });
  });
});
