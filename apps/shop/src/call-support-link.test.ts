import { readFileSync } from 'fs';
import { join } from 'path';

// #677: the reset-mode (index) and suspended-shop (waiting) Call support
// actions swallowed Linking.openURL failures (.catch(() => undefined)), so
// on a phone with no dialer app the tap did nothing — same silent-failure
// class fixed on shop Support (#613) and delivery reset/suspended (#667).
// Both must show the EN/TE generic-error notice and clear it on a fresh
// attempt.
const index = readFileSync(join(__dirname, '..', 'app', 'index.tsx'), 'utf8');
const waiting = readFileSync(join(__dirname, '..', 'app', 'waiting.tsx'), 'utf8');

describe.each([
  ['reset Call support (index)', index],
  ['suspended Call support (waiting)', waiting],
])('shop %s link failure feedback (#677)', (_name, src) => {
  it('does not swallow openURL failures silently', () => {
    expect(src).not.toContain('.catch(() => undefined)');
  });
  it('shows the EN/TE generic error notice when opening fails', () => {
    expect(src).toContain('setLinkFailed(true)');
    expect(src).toContain('linkFailed ? <Notice tone="warn"');
    expect(src).toContain("{t('errorGeneric')}");
  });
  it('clears the notice on a new attempt so retry feedback is fresh', () => {
    expect(src).toContain('setLinkFailed(false)');
  });
});
