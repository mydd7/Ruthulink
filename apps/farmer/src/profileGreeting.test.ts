import { readFileSync } from 'fs';
import { join } from 'path';
import { profileGreetingName } from './profileGreeting';

// #563: Profile greeted the farmer by the LAST word of his name — his
// surname for a normal two-word name, and literally "1" for the demo
// farmer ("Demo Farmer 1"). The stored name is one unstructured string
// (setup screen / Google), and many Telugu names are entered
// surname-first, so no token can be guessed as the given name: greet
// with the full name as entered, or not at all.
describe('profileGreetingName (#563)', () => {
  it('keeps a two-word name whole instead of the surname', () => {
    expect(profileGreetingName('Sathish Kodidela')).toBe('Sathish Kodidela');
  });

  it('keeps a surname-first name whole too', () => {
    expect(profileGreetingName('Kodidela Sathish')).toBe('Kodidela Sathish');
  });

  it('never reduces the demo name to its trailing number', () => {
    expect(profileGreetingName('Demo Farmer 1')).toBe('Demo Farmer 1');
  });

  it('collapses extra whitespace and trims', () => {
    expect(profileGreetingName('  Anitha   Rao ')).toBe('Anitha Rao');
  });

  it('returns null for empty / whitespace-only / missing names', () => {
    expect(profileGreetingName('')).toBeNull();
    expect(profileGreetingName('   ')).toBeNull();
    expect(profileGreetingName(undefined)).toBeNull();
    expect(profileGreetingName(null)).toBeNull();
  });

  it('Profile header no longer slices the last name token', () => {
    const profile = readFileSync(join(__dirname, '..', 'app', 'profile.tsx'), 'utf8');
    expect(profile).not.toContain("split(' ').slice(-1)");
    expect(profile).toContain('profileGreetingName');
  });
});
