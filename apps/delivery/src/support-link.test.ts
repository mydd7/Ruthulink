import { readFileSync } from 'fs';
import { join } from 'path';

// #603: delivery Support Call/Email swallowed Linking.openURL failures
// (.catch(() => undefined)), so on a phone with no dialer/mail app the tap
// did nothing and the driver got no feedback at the moment they needed help.
const common = readFileSync(join(__dirname, 'common-screens.tsx'), 'utf8');
const support = common.slice(
  common.indexOf('export function SupportScreen'),
  common.indexOf('export function DeleteAccountScreen'),
);

describe('delivery Support link failure feedback (#603)', () => {
  it('does not swallow openURL failures silently', () => {
    expect(support).not.toContain('.catch(() => undefined)');
  });
  it('shows the EN/TE generic error notice when opening fails', () => {
    expect(support).toContain("setLinkFailed(true)");
    expect(support).toContain("linkFailed ? <Notice tone=\"warn\"");
    expect(support).toContain("{t('errorGeneric')}");
  });
  it('clears the notice on a new attempt so retry feedback is fresh', () => {
    expect(support).toContain('setLinkFailed(false)');
  });
});
