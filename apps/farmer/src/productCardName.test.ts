import { productCardName } from './productCardName';

// Issue #520: the card title repeated the pack weight already shown on the
// bag and in the caption, truncating long names such as
// "Gromor Bharat NPK 10:26:26 (Godavari) 50kg" on Sathish's device.
describe('productCardName (#520)', () => {
  it('strips an exact trailing kg weight in English', () => {
    expect(productCardName('Gromor Bharat NPK 10:26:26 (Godavari) 50kg', 50))
      .toBe('Gromor Bharat NPK 10:26:26 (Godavari)');
    expect(productCardName('FACTAMFOS Bharat NPK 20:20:0:13 50 kg', 50))
      .toBe('FACTAMFOS Bharat NPK 20:20:0:13');
  });

  it('strips an exact trailing weight in Telugu', () => {
    expect(productCardName('Gromor Bharat యూరియా 45 కిలోలు', 45)).toBe('Gromor Bharat యూరియా');
  });

  it('leaves non-matching or unknown weights untouched', () => {
    expect(productCardName('Cotton Seed Bt 450g', 1)).toBe('Cotton Seed Bt 450g');
    expect(productCardName('Chlorpyrifos 1L (demo)', 1)).toBe('Chlorpyrifos 1L (demo)');
    expect(productCardName('NPK 20:20:0 50kg', 25)).toBe('NPK 20:20:0 50kg');
    expect(productCardName('NPK 20:20:0 50kg', 0)).toBe('NPK 20:20:0 50kg');
  });
});
