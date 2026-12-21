import { readFileSync } from 'fs';
import { join } from 'path';
import { filterPlaces, normalisePlaceQuery } from './locationSearch';

const mandals = [{ name: 'Suryapet' }, { name: 'Kodad' }, { name: 'Huzurnagar' }];
const villages = ['New Village', 'Old Village', 'Kodad Town'];

describe('location picker search (#345)', () => {
  it('normalises case and stray whitespace', () => {
    expect(normalisePlaceQuery('  KODAD  ')).toBe('kodad');
    expect(normalisePlaceQuery('new   village')).toBe('new village');
  });

  it('matches despite extra spaces and capitals', () => {
    expect(filterPlaces(mandals, '  kodad ', (m) => m.name).map((m) => m.name)).toEqual(['Kodad']);
    expect(filterPlaces(villages, 'NEW   village', (v) => v)).toEqual(['New Village']);
  });

  it('empty or whitespace-only query returns the full list in order', () => {
    expect(filterPlaces(mandals, '', (m) => m.name)).toEqual(mandals);
    expect(filterPlaces(villages, '   ', (v) => v)).toEqual(villages);
  });

  it('no match returns an empty list (screen must show an empty state)', () => {
    expect(filterPlaces(mandals, 'zzzz', (m) => m.name)).toEqual([]);
  });

  it('location screen wires the helper and both empty states with clear actions', () => {
    const screen = readFileSync(join(__dirname, '..', 'app', 'location.tsx'), 'utf8');
    expect(screen).toContain('filterPlaces');
    expect(screen).toContain("t('noMandalMatch')");
    expect(screen).toContain("t('noVillageMatch')");
    expect(screen).toContain("setMandalQuery('')");
    expect(screen).toContain("setVillageQuery('')");
  });
});
