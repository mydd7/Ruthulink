import { readFileSync } from 'fs';
import { join } from 'path';

// #637: every trip external action (Navigate maps, Call farmer, bill photo,
// emergency tel:112) went through one helper that swallowed
// Linking.openURL failures (.catch(() => undefined)), so on a phone with no
// maps/dialer app the tap did nothing and the driver got no feedback
// mid-trip — worst on the emergency call, where the report still fired.
const trip = readFileSync(join(__dirname, '..', 'app', 'trip', '[id].tsx'), 'utf8');

describe('delivery trip link failure feedback (#637)', () => {
  it('does not swallow openURL failures silently', () => {
    expect(trip).not.toContain('Linking.openURL(url).catch(() => undefined)');
  });
  it('shows the EN/TE generic error notice when opening fails', () => {
    expect(trip).toContain('setLinkFailed(true)');
    expect(trip).toContain('linkFailed ? <Notice tone="warn"');
    expect(trip).toContain("{t('errorGeneric')}");
  });
  it('clears the notice on a new attempt so retry feedback is fresh', () => {
    expect(trip).toContain('setLinkFailed(false)');
  });
  it('emergency still attempts the call before sending the report', () => {
    const emergency = trip.slice(trip.indexOf('const emergency'));
    expect(emergency.indexOf("open('tel:112')")).toBeGreaterThan(-1);
    expect(emergency.indexOf("open('tel:112')"))
      .toBeLessThan(emergency.indexOf("report('emergency')"));
  });
});
