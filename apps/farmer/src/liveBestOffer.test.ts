import type { Product } from '@rythulink/api';
import { liveBestOffer } from './liveBestOffer';
import { productCardAction } from './productGridAction';

// #750 (slice of #723): live cards showed MRP/'Price at shop' because the
// best offer was demo-only. A real live best offer now prices the card and
// enables ADD; every doubtful case falls back to the old View behaviour.
const base: Product = {
  id: 'dap', name: 'DAP 50kg', nameTe: 'DAP', category: 'fertiliser',
  unit: 'bag', weightKg: 50, mrpPaise: 135000, subsidised: true,
  availabilityOnly: false, description: '',
};
const offer = { pricePaise: 120000, shopId: 's1', shopName: 'Shop One', stockQty: 7 };

describe('liveBestOffer (#750)', () => {
  it('shows the real best live price and enables ADD', () => {
    const o = liveBestOffer({ ...base, bestOffer: offer });
    expect(o).toEqual(offer);
    expect(productCardAction({
      availabilityOnly: false, hasPrice: o !== null, cartQty: 0,
    }).kind).toBe('add');
  });

  it('no offer (unknown) stays unpriced, never invented', () => {
    expect(liveBestOffer({ ...base, bestOffer: null })).toBeNull();
    expect(liveBestOffer(base)).toBeNull();
  });

  it('urea (availability-only) never gets a card price, even if sent one', () => {
    expect(liveBestOffer({
      ...base, availabilityOnly: true, bestOffer: offer,
    })).toBeNull();
  });

  it('above-MRP, zero-price, shop-less and stock-less offers are dropped', () => {
    expect(liveBestOffer({ ...base, bestOffer: { ...offer, pricePaise: 135001 } })).toBeNull();
    expect(liveBestOffer({ ...base, bestOffer: { ...offer, pricePaise: 0 } })).toBeNull();
    expect(liveBestOffer({ ...base, bestOffer: { ...offer, shopId: '' } })).toBeNull();
    expect(liveBestOffer({ ...base, bestOffer: { ...offer, stockQty: 0 } })).toBeNull();
  });

  it('null MRP still shows a real offer price', () => {
    expect(liveBestOffer({ ...base, mrpPaise: null, bestOffer: offer })).toEqual(offer);
  });
});
