import { CLAIM_PAGE_SIZE, claimMatches, claimPage } from './claimSearch';

type Row = { id: string; name: string; mandal?: string; address?: string; claimed?: boolean };
const shop = (n: number, extra: Partial<Row> = {}): Row => ({
  id: `s${n}`, name: `Shop ${n}`, mandal: 'Suryapet', address: `Road ${n}`, ...extra,
});
const many = Array.from({ length: 75 }, (_, i) => shop(i + 1));

describe('claim search paging (#361)', () => {
  it('empty query lists unclaimed shops only', () => {
    const rows = [shop(1), shop(2, { claimed: true }), shop(3)];
    expect(claimMatches(rows, '').map((s) => s.id)).toEqual(['s1', 's3']);
    expect(claimMatches(rows, '   ').map((s) => s.id)).toEqual(['s1', 's3']);
  });

  it('search matches name, mandal and address, including claimed shops', () => {
    const rows = [
      shop(1, { name: 'Sri Sai Fertilisers' }),
      shop(2, { mandal: 'Kodad', claimed: true }),
      shop(3, { address: 'Near bus stand, Huzurnagar' }),
    ];
    expect(claimMatches(rows, 'sai').map((s) => s.id)).toEqual(['s1']);
    expect(claimMatches(rows, 'KODAD').map((s) => s.id)).toEqual(['s2']);
    expect(claimMatches(rows, 'huzurnagar').map((s) => s.id)).toEqual(['s3']);
    expect(claimMatches(rows, 'nomatch')).toEqual([]);
  });

  it('name + mandal words match across fields, any order (#504)', () => {
    const rows = [
      shop(1, { name: 'Sri Sai Fertilisers', mandal: 'Kodad', address: 'Main Road' }),
      shop(2, { name: 'Sri Sai Fertilisers', mandal: 'Suryapet', address: 'Main Road' }),
      shop(3, { name: 'Lakshmi Traders', mandal: 'Kodad', address: 'Near bus stand' }),
    ];
    expect(claimMatches(rows, 'Sai Kodad').map((s) => s.id)).toEqual(['s1']);
    expect(claimMatches(rows, 'Kodad Sai').map((s) => s.id)).toEqual(['s1']);
    expect(claimMatches(rows, 'sai main kodad').map((s) => s.id)).toEqual(['s1']);
  });

  it('punctuation and extra spaces in the query do not break matching (#504)', () => {
    const rows = [shop(1, { name: 'Sri Sai Fertilisers', mandal: 'Kodad' })];
    expect(claimMatches(rows, 'Sri Sai,  Kodad').map((s) => s.id)).toEqual(['s1']);
    expect(claimMatches(rows, '  sai   kodad ').map((s) => s.id)).toEqual(['s1']);
  });

  it('every query word must match — an unmatched word yields nothing (#504)', () => {
    const rows = [shop(1, { name: 'Sri Sai Fertilisers', mandal: 'Kodad' })];
    expect(claimMatches(rows, 'sai huzurnagar')).toEqual([]);
  });

  it('first page caps at the page size and reports the rest as remaining', () => {
    const page = claimPage(many, CLAIM_PAGE_SIZE);
    expect(CLAIM_PAGE_SIZE).toBe(30);
    expect(page.visible).toHaveLength(30);
    expect(page.visible[0]?.id).toBe('s1');
    expect(page.remaining).toBe(45);
  });

  it('show-more pages reveal every match, then nothing remains', () => {
    expect(claimPage(many, CLAIM_PAGE_SIZE * 2).visible).toHaveLength(60);
    expect(claimPage(many, CLAIM_PAGE_SIZE * 2).remaining).toBe(15);
    const all = claimPage(many, CLAIM_PAGE_SIZE * 3);
    expect(all.visible).toHaveLength(75);
    expect(all.remaining).toBe(0);
    expect(claimPage(many, 10_000).remaining).toBe(0);
  });

  it('Telugu-script query matches the English directory by sound (#752)', () => {
    const rows = [
      shop(1, { name: 'Sri Sai Fertilisers', mandal: 'Kodad', address: 'Main Road' }),
      shop(2, { name: 'Lakshmi Traders', mandal: 'Suryapet', address: 'Near bus stand' }),
      shop(3, { name: 'Venkateswara Agro', mandal: 'Huzurnagar', address: 'Market Road' }),
    ];
    // కోదాడ = Kodad, సూర్యాపేట = Suryapet, హుజూర్‌నగర్ = Huzurnagar
    expect(claimMatches(rows, 'కోదాడ').map((s) => s.id)).toEqual(['s1']);
    expect(claimMatches(rows, 'సూర్యాపేట').map((s) => s.id)).toEqual(['s2']);
    expect(claimMatches(rows, 'హుజూర్‌నగర్').map((s) => s.id)).toEqual(['s3']);
    // శ్రీ సాయి = Sri Sai (shop name, not just mandal)
    expect(claimMatches(rows, 'శ్రీ సాయి').map((s) => s.id)).toEqual(['s1']);
    // లక్ష్మి = Lakshmi
    expect(claimMatches(rows, 'లక్ష్మి').map((s) => s.id)).toEqual(['s2']);
  });

  it('mixed Telugu + English words must all match, any order (#752)', () => {
    const rows = [
      shop(1, { name: 'Sri Sai Fertilisers', mandal: 'Kodad' }),
      shop(2, { name: 'Sri Sai Fertilisers', mandal: 'Suryapet' }),
    ];
    expect(claimMatches(rows, 'సాయి Kodad').map((s) => s.id)).toEqual(['s1']);
    expect(claimMatches(rows, 'Kodad సాయి').map((s) => s.id)).toEqual(['s1']);
    expect(claimMatches(rows, 'సాయి హుజూర్‌నగర్')).toEqual([]);
  });

  it('Telugu query for an unlisted place, or a tiny fragment, matches nothing (#752)', () => {
    const rows = [shop(1, { name: 'Sri Sai Fertilisers', mandal: 'Kodad' })];
    expect(claimMatches(rows, 'ఖమ్మం')).toEqual([]); // Khammam — not listed
    expect(claimMatches(rows, 'క')).toEqual([]);
    expect(claimMatches(rows, 'సా')).toEqual([]);
  });

  it('a short match list shows in full with no remaining', () => {
    const page = claimPage(many.slice(0, 4), CLAIM_PAGE_SIZE);
    expect(page.visible).toHaveLength(4);
    expect(page.remaining).toBe(0);
  });
});
