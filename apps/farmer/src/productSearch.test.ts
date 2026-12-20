import { productMatchesQuery } from './productSearch';

const urea = {
  brand: 'Gromor', manufacturer: 'Coromandel International',
  grade: '46:0:0', name: 'Gromor Bharat Urea 45kg', nameTe: 'Gromor Bharat యూరియా 45 కిలోలు',
};
const dap = {
  brand: 'Gromor', manufacturer: 'Coromandel International',
  grade: '18:46:0', name: 'Gromor Bharat DAP 50kg', nameTe: 'Gromor Bharat DAP 50 కిలోలు',
};
const zinc = {
  brand: undefined, manufacturer: undefined,
  grade: undefined, name: 'Zinc Sulphate 10kg', nameTe: 'జింక్ సల్ఫేట్ 10 కిలోలు',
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
