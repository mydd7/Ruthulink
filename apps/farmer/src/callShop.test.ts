import { readFileSync } from 'fs';
import { join } from 'path';
import { openCallShop } from './callShop';

// #651: Call shop on the shop page and on product-page shop offers
// swallowed openURL failures (.catch(() => undefined)), so a tap with
// no dialler handler did nothing at all. A failed open must surface
// the existing EN/TE errorGeneric notice instead.
describe('openCallShop (#651)', () => {
  it('opens the tel: link for the shop number and reports success', async () => {
    const open = jest.fn(async () => undefined);
    await expect(openCallShop('9000000000', open)).resolves.toBe(true);
    expect(open).toHaveBeenCalledWith('tel:9000000000');
  });

  it('reports failure instead of swallowing a rejected open', async () => {
    const open = jest.fn(async () => { throw new Error('no handler'); });
    await expect(openCallShop('9000000000', open)).resolves.toBe(false);
  });
});

describe('farmer Call shop wiring (#651)', () => {
  const shop = readFileSync(join(__dirname, '..', 'app', 'shop', '[id].tsx'), 'utf8');
  const product = readFileSync(join(__dirname, '..', 'app', 'product', '[id].tsx'), 'utf8');

  it('shop page does not silently swallow openURL failures', () => {
    expect(shop).not.toContain('catch(() => undefined)');
    expect(shop).toContain("t('errorGeneric')");
    expect(shop).toContain('<Notice tone="warn"');
  });

  it('product page does not silently swallow openURL failures', () => {
    expect(product).not.toContain('catch(() => undefined)');
    expect(product).toContain("t('errorGeneric')");
    expect(product).toContain('<Notice tone="warn"');
  });
});
