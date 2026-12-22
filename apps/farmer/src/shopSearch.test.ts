import { shopMatchesQuery } from './shopSearch';

const shop = { name: 'M/s Sri Sai Fertilisers', village: 'Suryapet', mandal: 'Suryapet' };

describe('farmer shop search (#319)', () => {
  it('matches words across name/village/mandal in any order', () => {
    expect(shopMatchesQuery(shop, 'suryapet sri sai')).toBe(true);
    expect(shopMatchesQuery(shop, 'sai suryapet')).toBe(true);
    expect(shopMatchesQuery(shop, 'fertilisers sai')).toBe(true);
  });

  it('forgives extra spaces and omitted punctuation', () => {
    expect(shopMatchesQuery(shop, '  sri   sai ')).toBe(true);
    expect(shopMatchesQuery(shop, 'ms sri')).toBe(true);
    expect(shopMatchesQuery(shop, 'm/s sri')).toBe(true);
  });

  it('keeps single-word and empty behaviour, rejects non-matches', () => {
    expect(shopMatchesQuery(shop, '')).toBe(true);
    expect(shopMatchesQuery(shop, '   ')).toBe(true);
    expect(shopMatchesQuery(shop, 'sai')).toBe(true);
    expect(shopMatchesQuery(shop, 'sai kodad')).toBe(false);
    expect(shopMatchesQuery(shop, 'kodad')).toBe(false);
  });

  // #460: shop/village/mandal data is English-only. A Telugu query used to
  // strip to zero words and match EVERY shop, so the full list showed as
  // if it matched; a mixed query silently dropped the Telugu word.
  it('does not silently ignore Telugu words (#460)', () => {
    expect(shopMatchesQuery(shop, 'సూర్యాపేట')).toBe(false);
    expect(shopMatchesQuery(shop, 'శ్రీ సాయి')).toBe(false);
    expect(shopMatchesQuery(shop, 'sai సూర్యాపేట')).toBe(false);
    // Punctuation-only is still "no query", not a failed search.
    expect(shopMatchesQuery(shop, '!!!')).toBe(true);
    expect(shopMatchesQuery(shop, 'sai!')).toBe(true);
  });
});
