import {
  CLAIM_PAGE_SIZE, claimResultsPage, filterClaimShops, type ClaimShopLike,
} from './claim-search';

const shop = (n: number, over: Partial<ClaimShopLike> = {}): ClaimShopLike => ({
  name: `Shop ${n}`, mandal: 'Suryapet', address: `Road ${n}`, claimed: false, ...over,
});

describe('claim search paging (#396)', () => {
  const many = Array.from({ length: 75 }, (_, i) => shop(i + 1));

  it('pages in steps of 30 and reports what remains', () => {
    expect(CLAIM_PAGE_SIZE).toBe(30);
    const first = claimResultsPage(many, 1);
    expect(first.visible).toHaveLength(30);
    expect(first.remaining).toBe(45);
    const second = claimResultsPage(many, 2);
    expect(second.visible).toHaveLength(60);
    expect(second.remaining).toBe(15);
    const third = claimResultsPage(many, 3);
    expect(third.visible).toHaveLength(75);
    expect(third.remaining).toBe(0);
  });

  it('never hides matches silently: visible + remaining always equals total', () => {
    for (const pages of [1, 2, 3, 9]) {
      const { visible, remaining } = claimResultsPage(many, pages);
      expect(visible.length + remaining).toBe(many.length);
    }
  });

  it('search matches name/mandal/address case-insensitively, claimed included', () => {
    const shops = [
      shop(1, { name: 'Godavari Agri', claimed: true }),
      shop(2, { mandal: 'Kodad' }),
      shop(3, { address: 'Edga Road' }),
    ];
    expect(filterClaimShops(shops, 'godavari')).toHaveLength(1);
    expect(filterClaimShops(shops, 'KODAD')).toHaveLength(1);
    expect(filterClaimShops(shops, 'edga')).toHaveLength(1);
    expect(filterClaimShops(shops, 'nope')).toHaveLength(0);
  });

  it('empty query lists only unclaimed shops', () => {
    const shops = [shop(1), shop(2, { claimed: true }), shop(3)];
    expect(filterClaimShops(shops, '  ')).toHaveLength(2);
  });
});
