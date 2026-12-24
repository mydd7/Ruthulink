import { readFileSync } from 'fs';
import { join } from 'path';

// #669: the forced-update gate's "Update now" button discarded
// openStoreListing's boolean result (`void ...`), so when every store
// attempt failed (no Play Store handler, web listing also failing) the
// tap did nothing at all — on the one screen with no other way forward.
// A failed open must surface the existing EN/TE errorGeneric notice,
// matching Call shop (#651) and Support links (#611).
describe('farmer forced-update store link wiring (#669)', () => {
  const layout = readFileSync(join(__dirname, '..', 'app', '_layout.tsx'), 'utf8');

  it('does not discard the openStoreListing result', () => {
    expect(layout).toContain("openStoreListing('in.rythulink.farmer'");
    expect(layout).toContain('.then((ok) => { if (!ok) setUpdateFailed(true); })');
  });

  it('shows the errorGeneric notice when the store link fails to open', () => {
    expect(layout).toContain('setUpdateFailed(true)');
    expect(layout).toContain("t('errorGeneric')");
    expect(layout).toContain('<Notice tone="warn"');
  });
});
