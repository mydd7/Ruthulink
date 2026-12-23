import { APP_VERSION, SUPPORT, hasSupportContact, updateRequired } from './session';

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

describe('SUPPORT contact (#628)', () => {
  it('ships unconfigured — no demo/invented phone, officer or email', () => {
    // Real monitored values land here only when Sathish supplies them (#4);
    // until then every app must hide call/email actions, not show a fake.
    expect(SUPPORT).toEqual({ phone: null, officer: null, email: null });
    expect(hasSupportContact()).toBe(false);
  });

  it('treats blank strings as unconfigured and any real channel as configured', () => {
    expect(hasSupportContact({ phone: '  ', officer: '', email: null })).toBe(false);
    expect(hasSupportContact({ phone: null, officer: null, email: 'help@example.org' })).toBe(true);
    expect(hasSupportContact({ phone: '12345', officer: null, email: null })).toBe(true);
    expect(hasSupportContact({ phone: null, officer: 'A Person', email: null })).toBe(true);
  });
});
