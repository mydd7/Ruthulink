import { shopCardA11yLabel } from './shopCardLabel';

describe('shopCardA11yLabel (#633)', () => {
  it('announces name, place/distance and orderable status as one label', () => {
    expect(shopCardA11yLabel({
      name: 'Sri Sai Traders',
      meta: 'Suryapet · 1.2 km',
      statusLabel: 'Order here',
    })).toBe('Sri Sai Traders, Suryapet · 1.2 km, Order here');
  });

  it('includes You-bought-here when the home rail shows it', () => {
    expect(shopCardA11yLabel({
      name: 'Sri Sai Traders',
      meta: 'Suryapet · 1.2 km',
      statusLabel: 'Order here',
      boughtHereLabel: 'You bought here',
    })).toBe('Sri Sai Traders, Suryapet · 1.2 km, Order here, You bought here');
  });

  it('omits unknown status instead of guessing orderable', () => {
    expect(shopCardA11yLabel({
      name: 'Sri Sai Traders',
      meta: 'Suryapet · 1.2 km',
      statusLabel: undefined,
    })).toBe('Sri Sai Traders, Suryapet · 1.2 km');
  });

  it('drops blank parts so no stray separators are read', () => {
    expect(shopCardA11yLabel({ name: 'Sri Sai Traders', meta: '  ', statusLabel: '' }))
      .toBe('Sri Sai Traders');
  });
});
