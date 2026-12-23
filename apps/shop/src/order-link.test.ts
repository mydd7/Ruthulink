import { openOrderLink } from './order-link';

describe('openOrderLink (#645)', () => {
  it('reports success when the dialer/maps app opens', async () => {
    const open = jest.fn(async () => undefined);
    await expect(openOrderLink('tel:9000000000', open)).resolves.toBe(true);
    expect(open).toHaveBeenCalledWith('tel:9000000000');
  });

  it('reports failure instead of swallowing it when no app opens the link', async () => {
    const open = jest.fn(async () => { throw new Error('no activity found'); });
    await expect(openOrderLink('tel:9000000000', open)).resolves.toBe(false);
  });

  it('reports failure for a maps link the OS refuses', async () => {
    const open = jest.fn(() => Promise.reject(new Error('refused')));
    await expect(openOrderLink('https://maps.example.invalid/', open)).resolves.toBe(false);
  });
});
