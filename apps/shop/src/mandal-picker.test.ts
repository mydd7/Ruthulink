import { MANDAL_PAGE_SIZE, filterMandals, mandalPage } from './mandal-picker';

const mandals = Array.from({ length: 23 }, (_, i) => ({ name: `Mandal ${i + 1}` }));

describe('shop register mandal picker (#402)', () => {
  it('first page reports the 11 mandals still hidden', () => {
    const page = mandalPage(filterMandals(mandals, ''), MANDAL_PAGE_SIZE);
    expect(page.visible).toHaveLength(12);
    expect(page.remaining).toBe(11);
  });

  it('paging once more reaches every mandal', () => {
    const page = mandalPage(filterMandals(mandals, ''), MANDAL_PAGE_SIZE * 2);
    expect(page.visible).toHaveLength(23);
    expect(page.remaining).toBe(0);
  });

  it('search is case/space-insensitive and can return no matches', () => {
    expect(filterMandals(mandals, ' mandal 23 ')).toEqual([{ name: 'Mandal 23' }]);
    expect(filterMandals(mandals, 'nowhere')).toEqual([]);
    expect(mandalPage([], MANDAL_PAGE_SIZE)).toEqual({ visible: [], remaining: 0 });
  });
});
