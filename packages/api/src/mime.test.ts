import { inferMimeType } from './client';

describe('inferMimeType (issue #15)', () => {
  it('trusts a reported mime type', () => {
    expect(inferMimeType('IMG_1.HEIC', 'image/heic')).toBe('image/heic');
    expect(inferMimeType('a.jpg', 'image/png')).toBe('image/png');
  });
  it('infers HEIC/HEIF from extension instead of defaulting to jpeg', () => {
    expect(inferMimeType('IMG_0001.HEIC')).toBe('image/heic');
    expect(inferMimeType('photo.heif', null)).toBe('image/heic');
  });
  it('infers png/webp/pdf from extension, case-insensitively', () => {
    expect(inferMimeType('bill.PNG')).toBe('image/png');
    expect(inferMimeType('bill.webp')).toBe('image/webp');
    expect(inferMimeType('licence.PDF')).toBe('application/pdf');
  });
  it('defaults unknown/jpg to jpeg', () => {
    expect(inferMimeType('photo.jpg')).toBe('image/jpeg');
    expect(inferMimeType('photo')).toBe('image/jpeg');
  });
  it('normalises picker types the API spells differently (issue #31)', () => {
    expect(inferMimeType('IMG.heif', 'image/heif')).toBe('image/heic');
    expect(inferMimeType('a.jpg', 'image/jpg')).toBe('image/jpeg');
    expect(inferMimeType('a.jpg', 'IMAGE/JPEG ')).toBe('image/jpeg');
    expect(inferMimeType('a.jpg', '')).toBe('image/jpeg');
  });
});
