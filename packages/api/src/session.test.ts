import { APP_VERSION, updateRequired } from './session';

describe('updateRequired', () => {
  it('compares against the version the app reports', () => {
    expect(updateRequired('1.2.0', '1.1.9')).toBe(true);
    expect(updateRequired('1.2.0', '1.2.0')).toBe(false);
    expect(updateRequired('1.2.0', '1.3.0')).toBe(false);
  });

  it('falls back to APP_VERSION when the app has no version', () => {
    expect(updateRequired(APP_VERSION, undefined)).toBe(false);
    expect(updateRequired('99.0.0', undefined)).toBe(true);
  });

  it('never blocks on a missing or malformed min version', () => {
    expect(updateRequired('')).toBe(false);
    expect(updateRequired(undefined as unknown as string)).toBe(false);
  });
});
