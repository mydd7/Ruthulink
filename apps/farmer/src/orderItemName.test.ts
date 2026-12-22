import { orderItemDisplayName } from './orderItemName';

// #448: order items carry only the English product_name snapshot from the
// server, so TE mode showed English names on Orders + order detail even
// though cart/checkout (#325) already resolve the Telugu name.
const catalogue = [
  { id: 'p7', nameTe: 'వేప పిండి 25 కిలోలు' },
  { id: 'p8', nameTe: '' },
];
const demo = [{ id: 'p7', nameTe: 'డెమో వేప పిండి' }];

describe('orderItemDisplayName (#448)', () => {
  it('shows the Telugu catalogue name in TE mode', () => {
    expect(orderItemDisplayName(
      { productId: 'p7', productName: 'Neem Cake 25kg' }, 'te', catalogue, demo,
    )).toBe('వేప పిండి 25 కిలోలు');
  });

  it('falls back to the demo catalogue name in TE mode', () => {
    expect(orderItemDisplayName(
      { productId: 'p7', productName: 'Neem Cake 25kg' }, 'te', null, demo,
    )).toBe('డెమో వేప పిండి');
  });

  it('falls back to the server English name when no Telugu name exists', () => {
    expect(orderItemDisplayName(
      { productId: 'p8', productName: 'Vermicompost 25kg' }, 'te', catalogue, demo,
    )).toBe('Vermicompost 25kg');
    expect(orderItemDisplayName(
      { productId: 'unknown', productName: 'DAP 50kg' }, 'te', catalogue, demo,
    )).toBe('DAP 50kg');
    expect(orderItemDisplayName(
      { productId: 'p7', productName: 'Neem Cake 25kg' }, 'te', null, undefined,
    )).toBe('Neem Cake 25kg');
  });

  it('keeps the English name in EN mode', () => {
    expect(orderItemDisplayName(
      { productId: 'p7', productName: 'Neem Cake 25kg' }, 'en', catalogue, demo,
    )).toBe('Neem Cake 25kg');
  });
});
