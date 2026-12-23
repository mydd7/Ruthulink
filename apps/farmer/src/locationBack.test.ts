import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #617: the Location picker had no visible Back. It is not a tab
// route (tab bar hidden) and its only exits — GPS or picking a village —
// both change the saved location, so a farmer who opened Change location
// by mistake, or wants to keep the current village, had only the iOS
// edge-swipe / Android hardware back. Same guarded go-back pattern as
// Help (#605) and the info screens (#470), with /home as the fallback
// (guest-first landing; location is also entered from Home).
// Route component carries router/session deps, so guard the wiring in
// source like infoScreens.test.ts does.
const location = readFileSync(
  join(__dirname, '..', 'app', 'location.tsx'), 'utf8');

describe('farmer location picker Back (#617)', () => {
  it('offers a guarded Back with /home fallback, never bare router.back()', () => {
    expect(location).toContain("useGoBack('/home')");
    expect(location).toContain("label={t('back')}");
    expect(location).toContain('icon="arrow-left"');
    expect(location).not.toContain('onPress={() => router.back()}');
  });

  it('Back is the sticky bottom action so it stays reachable in the long list', () => {
    expect(location).toContain(
      "<Screen bottom={<SecondaryButton label={t('back')}");
  });

  it('existing GPS and village-pick exits stay', () => {
    expect(location).toContain("label={locating ? t('locating') : t('useCurrentLocation')}");
    expect(location).toContain('onPress={() => pickVillage(v)}');
  });
});
