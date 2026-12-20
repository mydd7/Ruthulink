import { googleAvailability, googleClientIdFor, googleClientIds } from './googleConfig';

const IDS = { web: 'w.apps', ios: 'i.apps', android: '' };

describe('googleClientIds', () => {
  it('reads app.json extra and trims', () => {
    expect(googleClientIds({ googleClientIds: { web: ' w ', ios: 'i', android: 7 } }))
      .toEqual({ web: 'w', ios: 'i', android: '' });
  });
  it('lets build env win over app.json', () => {
    expect(googleClientIds({ googleClientIds: { android: 'old' } }, { android: 'new' }).android).toBe('new');
  });
  it('is empty without config', () => {
    expect(googleClientIds(undefined)).toEqual({ web: '', ios: '', android: '' });
    expect(googleClientIds(null, { web: '  ' })).toEqual({ web: '', ios: '', android: '' });
  });
});

describe('googleAvailability', () => {
  it('needs the client ID for the platform it runs on', () => {
    expect(googleClientIdFor('android', IDS)).toBe('');
    // Android with only web + iOS IDs must not try (expo-auth-session throws).
    expect(googleAvailability('android', IDS, false)).toBe('notConfigured');
    expect(googleAvailability('ios', IDS, false)).toBe('ready');
    expect(googleAvailability('web', IDS, false)).toBe('ready');
  });
  it('is off in Expo Go on phones, since the redirect cannot come back', () => {
    expect(googleAvailability('ios', IDS, true)).toBe('expoGo');
    expect(googleAvailability('web', IDS, true)).toBe('ready');
    expect(googleAvailability('android', IDS, true)).toBe('notConfigured');
  });
});
