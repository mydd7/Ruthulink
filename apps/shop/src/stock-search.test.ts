import { readFileSync } from 'fs';
import { join } from 'path';
import { stockProductMatchesQuery } from './stock-search';

const gromorDap = {
  name: 'Gromor Bharat DAP 50kg',
  nameTe: 'Gromor Bharat DAP 50 కిలోలు',
  brand: 'Gromor',
  manufacturer: 'Coromandel International',
  grade: '18:46:0',
};
const urea = {
  name: 'Gromor Bharat Urea 45kg',
  nameTe: 'Gromor Bharat యూరియా 45 కిలోలు',
  brand: 'Gromor',
  manufacturer: 'Coromandel International',
  grade: '46:0:0',
};
const plain = {
  name: 'NPK 20:20:0:13 50kg', nameTe: '', brand: undefined,
  manufacturer: undefined, grade: '20:20:0:13',
};

describe('stockProductMatchesQuery (#480)', () => {
  it('matches the manufacturer printed on the stock card', () => {
    expect(stockProductMatchesQuery(gromorDap, 'Coromandel')).toBe(true);
    expect(stockProductMatchesQuery(gromorDap, 'coromandel international')).toBe(true);
    expect(stockProductMatchesQuery(plain, 'Coromandel')).toBe(false);
  });

  it('matches multi-word queries across fields in any order', () => {
    expect(stockProductMatchesQuery(gromorDap, 'DAP Gromor')).toBe(true);
    expect(stockProductMatchesQuery(gromorDap, 'Coromandel DAP')).toBe(true);
    expect(stockProductMatchesQuery(gromorDap, 'Gromor urea')).toBe(false);
  });

  it('matches grades however they are typed, and only that grade', () => {
    expect(stockProductMatchesQuery(urea, '46 0 0')).toBe(true);
    expect(stockProductMatchesQuery(urea, '46-0-0')).toBe(true);
    expect(stockProductMatchesQuery(urea, '4600')).toBe(true);
    expect(stockProductMatchesQuery(gromorDap, '4600')).toBe(false);
  });

  it('still matches name, brand and Telugu name; empty query matches all', () => {
    expect(stockProductMatchesQuery(gromorDap, 'dap')).toBe(true);
    expect(stockProductMatchesQuery(gromorDap, 'gromor')).toBe(true);
    expect(stockProductMatchesQuery(urea, 'యూరియా')).toBe(true);
    expect(stockProductMatchesQuery(plain, '')).toBe(true);
    expect(stockProductMatchesQuery(plain, '   ')).toBe(true);
  });

  // Source guard: the Stock screen must actually use the helper, not the
  // old single-substring match that ignored manufacturer.
  it('stock screen searches via stockProductMatchesQuery', () => {
    const stock = readFileSync(join(__dirname, '..', 'app', 'stock.tsx'), 'utf8');
    expect(stock).toContain('stockProductMatchesQuery(r.product, search)');
    expect(stock).not.toContain('r.product.name.toLowerCase().includes(q)');
  });
});
