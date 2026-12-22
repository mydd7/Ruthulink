import { productMatchesQuery } from './productSearch';

const urea = {
  brand: 'Gromor', manufacturer: 'Coromandel International', category: 'straight',
  grade: '46:0:0', name: 'Gromor Bharat Urea 45kg', nameTe: 'Gromor Bharat యూరియా 45 కిలోలు',
};
const dap = {
  brand: 'Gromor', manufacturer: 'Coromandel International', category: 'straight',
  grade: '18:46:0', name: 'Gromor Bharat DAP 50kg', nameTe: 'Gromor Bharat DAP 50 కిలోలు',
};
const zinc = {
  brand: undefined, manufacturer: undefined, category: 'micronutrient',
  grade: undefined, name: 'Zinc Sulphate 10kg', nameTe: 'జింక్ సల్ఫేట్ 10 కిలోలు',
};
const neem = {
  brand: undefined, manufacturer: undefined, category: 'organic',
  grade: undefined, name: 'Neem Cake 25kg', nameTe: 'వేప పిండి 25 కిలోలు',
};
const npk = {
  brand: undefined, manufacturer: undefined, category: 'complex',
  grade: '20:20:0:13', name: 'NPK 20:20:0:13 50kg', nameTe: 'NPK 20:20:0:13 50 కిలోలు',
};
const soluble = {
  brand: undefined, manufacturer: undefined, category: 'water_soluble',
  grade: '13:0:45', name: 'Potassium Nitrate 13:0:45 1kg', nameTe: 'పొటాషియం నైట్రేట్ 13:0:45 1 కిలో',
};
const bio = {
  brand: undefined, manufacturer: undefined, category: 'biofertiliser',
  grade: undefined, name: 'Azospirillum 1kg', nameTe: 'అజోస్పైరిల్లమ్ 1 కిలో',
};

describe('productMatchesQuery (#315)', () => {
  it('keeps single-word matches that already worked', () => {
    expect(productMatchesQuery(urea, 'urea')).toBe(true);
    expect(productMatchesQuery(urea, 'GROMOR')).toBe(true);
    expect(productMatchesQuery(zinc, 'జింక్')).toBe(true);
    expect(productMatchesQuery(urea, '')).toBe(true);
    expect(productMatchesQuery(urea, 'potash')).toBe(false);
  });

  it('matches brand/manufacturer + product words in any order', () => {
    expect(productMatchesQuery(dap, 'coromandel dap')).toBe(true);
    expect(productMatchesQuery(dap, 'dap coromandel')).toBe(true);
    expect(productMatchesQuery(urea, 'gromor urea')).toBe(true);
    expect(productMatchesQuery(dap, 'coromandel urea')).toBe(false);
  });

  it('matches grades however the farmer types them, and only that grade', () => {
    for (const q of ['46:0:0', '46 0 0', '46-0-0', '4600', 'urea 46 0 0']) {
      expect(productMatchesQuery(urea, q)).toBe(true);
      expect(productMatchesQuery(dap, q)).toBe(false);
    }
    expect(productMatchesQuery(dap, '18 46')).toBe(true);
    expect(productMatchesQuery(urea, '18 46')).toBe(false);
  });

  it('matches multi-token Telugu queries and ignores extra spaces', () => {
    expect(productMatchesQuery(zinc, 'జింక్  సల్ఫేట్')).toBe(true);
    expect(productMatchesQuery(urea, '  gromor   urea  ')).toBe(true);
    expect(productMatchesQuery(zinc, 'జింక్ యూరియా')).toBe(false);
  });
});

describe('productMatchesQuery category words (#482)', () => {
  it('matches the English category-tile word for every category', () => {
    expect(productMatchesQuery(neem, 'organic')).toBe(true);
    expect(productMatchesQuery(zinc, 'micronutrient')).toBe(true);
    expect(productMatchesQuery(zinc, 'micro-nutrients')).toBe(true);
    expect(productMatchesQuery(soluble, 'water soluble')).toBe(true);
    expect(productMatchesQuery(npk, 'complex')).toBe(true);
    expect(productMatchesQuery(urea, 'straight')).toBe(true);
    expect(productMatchesQuery(bio, 'biofertiliser')).toBe(true);
  });

  it('matches the Telugu category-tile label for every category', () => {
    expect(productMatchesQuery(neem, 'సేంద్రీయం')).toBe(true);
    expect(productMatchesQuery(zinc, 'సూక్ష్మ పోషకాలు')).toBe(true);
    expect(productMatchesQuery(soluble, 'నీటిలో కరిగేవి')).toBe(true);
    expect(productMatchesQuery(npk, 'కాంప్లెక్స్')).toBe(true);
    expect(productMatchesQuery(bio, 'జీవ ఎరువులు')).toBe(true);
  });

  it('combines a category word with product words, and only its own category', () => {
    expect(productMatchesQuery(neem, 'organic neem')).toBe(true);
    expect(productMatchesQuery(neem, 'సేంద్రీయం వేప')).toBe(true);
    expect(productMatchesQuery(dap, 'organic')).toBe(false);
    expect(productMatchesQuery(dap, 'organic dap')).toBe(false);
    expect(productMatchesQuery(neem, 'micronutrient')).toBe(false);
  });
});
