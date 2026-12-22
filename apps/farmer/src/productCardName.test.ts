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

  // Issue #581: pack forms in the real catalogue survived the #520 strip —
  // EN/TE 500g packs (weightKg 0.5) and TE 1kg packs ending "1 కిలో"
  // (singular; the regex only knew కిలోలు), so those titles kept repeating
  // the weight the bag/caption already show, EN/TE inconsistently.
  it('strips an exact trailing gram weight for sub-kg packs (#581)', () => {
    expect(productCardName('Chelated Zinc EDTA 12% 500g', 0.5))
      .toBe('Chelated Zinc EDTA 12%');
    expect(productCardName('Chelated Iron EDTA 12% 500 g', 0.5))
      .toBe('Chelated Iron EDTA 12%');
    expect(productCardName('చెలేటెడ్ జింక్ EDTA 12% 500 గ్రా', 0.5))
      .toBe('చెలేటెడ్ జింక్ EDTA 12%');
  });

  it('strips the Telugu singular కిలో for 1kg packs (#581)', () => {
    expect(productCardName('నీటిలో కరిగే 19:19:19 1 కిలో', 1))
      .toBe('నీటిలో కరిగే 19:19:19');
    expect(productCardName('హ్యూమిక్ యాసిడ్ 1 కిలో', 1)).toBe('హ్యూమిక్ యాసిడ్');
  });

  it('leaves non-matching or unknown weights untouched', () => {
    expect(productCardName('Cotton Seed Bt 450g', 1)).toBe('Cotton Seed Bt 450g');
    expect(productCardName('Chlorpyrifos 1L (demo)', 1)).toBe('Chlorpyrifos 1L (demo)');
    expect(productCardName('NPK 20:20:0 50kg', 25)).toBe('NPK 20:20:0 50kg');
    expect(productCardName('NPK 20:20:0 50kg', 0)).toBe('NPK 20:20:0 50kg');
    // Volume is not stated elsewhere on the card, so 1L / 1 లీ stay (#581).
    expect(productCardName('Seaweed Extract 1L', 1)).toBe('Seaweed Extract 1L');
    expect(productCardName('సీవీడ్ సారం 1 లీ', 1)).toBe('సీవీడ్ సారం 1 లీ');
    // A gram suffix that is not the product's weight stays.
    expect(productCardName('Chelated Zinc EDTA 12% 500g', 1))
      .toBe('Chelated Zinc EDTA 12% 500g');
    expect(productCardName('నీటిలో కరిగే 19:19:19 1 కిలో', 2))
      .toBe('నీటిలో కరిగే 19:19:19 1 కిలో');
  });
});
