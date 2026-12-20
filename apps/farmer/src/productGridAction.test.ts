import { productCardAction } from './productGridAction';

describe('productCardAction', () => {
  it('never offers ADD for an availability-only product, even when priced', () => {
    expect(productCardAction({ availabilityOnly: true, hasPrice: true, cartQty: 0 }))
      .toEqual({ kind: 'view', qty: 0 });
  });

  it('hides the stepper for an availability-only product with a stale cart line', () => {
    expect(productCardAction({ availabilityOnly: true, hasPrice: true, cartQty: 3 }))
      .toEqual({ kind: 'view', qty: 0 });
  });

  it('offers ADD/stepper for a normal priced product', () => {
    expect(productCardAction({ availabilityOnly: false, hasPrice: true, cartQty: 2 }))
      .toEqual({ kind: 'add', qty: 2 });
  });

  it('shows view action for an unpriced product', () => {
    expect(productCardAction({ availabilityOnly: false, hasPrice: false, cartQty: 0 }))
      .toEqual({ kind: 'view', qty: 0 });
  });
});
