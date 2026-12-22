import { readFileSync } from 'fs';
import { join } from 'path';
import { filterPlaces, normalisePlaceQuery, visibleMandals } from './locationSearch';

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

  // #392: after picking a mandal the village picker sat below all 23
  // mandal cards. Collapse to the selected card so villages follow.
  it('collapses to the selected mandal when not searching or expanded', () => {
    expect(visibleMandals(mandals, 'Kodad', '', false).map((m) => m.name)).toEqual(['Kodad']);
    expect(visibleMandals(mandals, 'Kodad', '   ', false).map((m) => m.name)).toEqual(['Kodad']);
  });

  it('searching or expanding always shows the full filtered list', () => {
    // Caller passes the already-filtered list; collapse must not hide it.
    const filtered = filterPlaces(mandals, 'sury', (m) => m.name);
    expect(visibleMandals(filtered, 'Kodad', 'sury', false).map((m) => m.name)).toEqual(['Suryapet']);
    expect(visibleMandals(mandals, 'Kodad', '', true)).toEqual(mandals);
  });

  it('no selection (or a selection outside the list) shows everything', () => {
    expect(visibleMandals(mandals, null, '', false)).toEqual(mandals);
    expect(visibleMandals(mandals, 'Nowhere', '', false)).toEqual(mandals);
  });

  it('location screen wires the collapse helper and Change label', () => {
    const screen = readFileSync(join(__dirname, '..', 'app', 'location.tsx'), 'utf8');
    expect(screen).toContain('visibleMandals');
    expect(screen).toContain("t('changeVillage')");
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

describe('location picker Telugu-script search (#500)', () => {
  const realMandals = [
    'Ananthagiri', 'Atmakur (S)', 'Chilkur', 'Chinthalapalem', 'Chivemla',
    'Garidepally', 'Huzurnagar', 'Jajireddygudem', 'Kodad', 'Maddirala',
    'Mattampally', 'Mellachervu', 'Mothey', 'Munagala', 'Nadigudem',
    'Nagaram', 'Nereducherla', 'Nuthanakal', 'Palakeedu', 'Penpahad',
    'Suryapet', 'Thirumalagiri', 'Thungaturthy',
  ].map((name) => ({ name }));
  const find = (q: string) => filterPlaces(realMandals, q, (m) => m.name).map((m) => m.name);

  it('Telugu-script mandal names find their English directory entry', () => {
    expect(find('కోదాడ')).toContain('Kodad');
    expect(find('సూర్యాపేట')).toContain('Suryapet');
    expect(find('హుజూర్‌నగర్')).toContain('Huzurnagar');
    expect(find('చిలుకూరు')).toContain('Chilkur');
    expect(find('మునగాల')).toContain('Munagala');
    expect(find('గరిడేపల్లి')).toContain('Garidepally');
    expect(find('తుంగతుర్తి')).toContain('Thungaturthy');
    expect(find('నేరేడుచెర్ల')).toContain('Nereducherla');
    expect(find('అనంతగిరి')).toContain('Ananthagiri');
    expect(find('మోతే')).toContain('Mothey');
    expect(find('నూతనకల్')).toContain('Nuthanakal');
    expect(find('పాలకీడు')).toContain('Palakeedu');
    expect(find('చివెంల')).toEqual(['Chivemla']);
    expect(find('కోదాడ')).toEqual(['Kodad']);
  });

  it('Telugu-script village names find their English directory entry', () => {
    const villages = ['Pillalamarri', 'Ramapuram', 'Balemla', 'Kuchipudi'];
    expect(filterPlaces(villages, 'పిల్లలమర్రి', (v) => v)).toEqual(['Pillalamarri']);
    expect(filterPlaces(villages, 'రామాపురం', (v) => v)).toEqual(['Ramapuram']);
  });

  it('a Telugu query for a place that is not listed still matches nothing', () => {
    expect(find('ఖమ్మం')).toEqual([]);
    expect(find('హైదరాబాద్')).toEqual([]);
  });

  it('English search is unchanged by the Telugu path', () => {
    expect(find('kodad')).toEqual(['Kodad']);
    expect(find('  SURYA ')).toEqual(['Suryapet']);
    expect(find('zzzz')).toEqual([]);
  });
});
