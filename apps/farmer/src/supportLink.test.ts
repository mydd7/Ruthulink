import { readFileSync } from 'fs';
import { join } from 'path';
import { openSupportLink } from './supportLink';

// #611: farmer Support Call/Email swallowed openURL failures
// (.catch(() => undefined)), so a tap with no dialer/mail app did
// nothing at all. A failed open must surface the existing EN/TE
// errorGeneric notice instead.
describe('openSupportLink (#611)', () => {
  it('reports success when the link opens', async () => {
    const open = jest.fn(async () => undefined);
    await expect(openSupportLink('tel:123', open)).resolves.toBe(true);
    expect(open).toHaveBeenCalledWith('tel:123');
  });

  it('reports failure instead of swallowing a rejected open', async () => {
    const open = jest.fn(async () => { throw new Error('no handler'); });
    await expect(openSupportLink('mailto:a@b.c', open)).resolves.toBe(false);
  });
});

describe('farmer Support screen wiring (#611)', () => {
  const support = readFileSync(join(__dirname, '..', 'app', 'support.tsx'), 'utf8');

  it('does not silently swallow openURL failures', () => {
    expect(support).not.toContain('catch(() => undefined)');
  });

  it('shows the existing errorGeneric notice on failure', () => {
    expect(support).toContain("t('errorGeneric')");
    expect(support).toContain('<Notice tone="warn"');
  });
});

// #675: the password-reset "Call <support>" button on the login screen
// still swallowed openURL failures, so a farmer with no dialer handler
// tapped and nothing happened. It must use the same helper + notice.
describe('farmer login reset Call wiring (#675)', () => {
  const login = readFileSync(join(__dirname, '..', 'app', 'login.tsx'), 'utf8');

  it('does not silently swallow openURL failures', () => {
    expect(login).not.toContain('catch(() => undefined)');
  });

  it('opens the support link through openSupportLink', () => {
    expect(login).toContain('openSupportLink');
  });

  it('shows the existing errorGeneric notice on failure', () => {
    expect(login).toContain("t('errorGeneric')");
    expect(login).toContain('<Notice tone="warn"');
  });
});
