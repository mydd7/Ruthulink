import { readFileSync } from 'fs';
import { join } from 'path';
import { goBackOr } from './useGoBack';

// Issue #470: farmer Privacy/Terms/Support wired Back to bare
// router.back() — with no navigation history (deep link, web refresh,
// restored route) the tap did nothing and these routes have no tab bar,
// so the farmer was stuck. Shop/delivery guard the same screens with a
// /profile fallback. Support also showed the support email as plain text
// with no tappable mailto action, unlike shop/delivery.
const read = (name: string) =>
  readFileSync(join(__dirname, '..', 'app', name), 'utf8');
const privacy = read('privacy.tsx');
const terms = read('terms.tsx');
const support = read('support.tsx');
const help = read('help.tsx');

describe('goBackOr (#470)', () => {
  it('goes back when history exists', () => {
    const router = { canGoBack: () => true, back: jest.fn(), replace: jest.fn() };
    goBackOr(router, '/profile');
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('falls back to /profile when there is no history', () => {
    const router = { canGoBack: () => false, back: jest.fn(), replace: jest.fn() };
    goBackOr(router, '/profile');
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/profile');
  });

  it('falls back if canGoBack throws', () => {
    const router = {
      canGoBack: () => { throw new Error('nav not ready'); },
      back: jest.fn(), replace: jest.fn(),
    };
    goBackOr(router, '/profile');
    expect(router.replace).toHaveBeenCalledWith('/profile');
  });
});

// Route components carry router/session deps, so guard the wiring in
// source like screenCopy.test.ts does.
describe('farmer info screens wiring (#470)', () => {
  it.each([
    ['privacy', privacy],
    ['terms', terms],
    ['support', support],
  ])('%s Back uses the guarded go-back with /profile fallback', (_name, src) => {
    expect(src).toContain("useGoBack('/profile')");
    expect(src).not.toContain('onPress={() => router.back()}');
  });

<<<<<<< HEAD
  // Issue #605: Help was the only info screen with no in-app Back at
  // all — tab bar hidden on /help, no hardware back on iPhone.
  it('help offers a guarded Back beside the Support action', () => {
    expect(help).toContain("useGoBack('/profile')");
    expect(help).toContain("label={t('back')}");
    expect(help).toContain('icon="arrow-left"');
    expect(help).not.toContain('onPress={() => router.back()}');
    // Existing Support primary action stays.
    expect(help).toContain("label={t('support')}");
    expect(help).toContain("router.push('/support')");
  });

  it('support offers a tappable email action beside Call', () => {
    expect(support).toContain('label={SUPPORT.email}');
=======
  it('support actions are conditional on a configured contact (#628)', () => {
    // No fake demo contact: call/email buttons render only when SUPPORT
    // has real values (#4); copy comes from supportCopy, which reads as
    // "being set up" while unconfigured.
    expect(support).toContain('supportCopy(lang, SUPPORT)');
    expect(support).toContain('const phone = SUPPORT.phone?.trim() || null;');
    expect(support).toContain('const email = SUPPORT.email?.trim() || null;');
    expect(support).toContain('{phone ? (');
    expect(support).toContain('{email ? (');
>>>>>>> pr/632
    expect(support).toContain('icon="email-outline"');
    expect(support).toContain('mailto:${email}');
    expect(support).toContain('tel:${phone}');
    expect(support).not.toContain('supportBody');
  });
});
