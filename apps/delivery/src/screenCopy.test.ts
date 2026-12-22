import { readFileSync } from 'fs';
import { join } from 'path';

// Audit defect 12 (2026-12-20): delivery Trips repeated "Trip offers" in the
// AppHeader and the section header below it, though the screen also lists
// the active trip. Header uses the tab label; the section keeps tripOffers.
const trips = readFileSync(join(__dirname, '..', 'app', 'trips.tsx'), 'utf8');

describe('delivery screen copy (audit defect 12)', () => {
  it('Trips header is the tab label, section header keeps tripOffers once', () => {
    expect(trips).toContain("<AppHeader title={t('trips')}");
    expect(trips.match(/t\('tripOffers'\)/g)).toHaveLength(1);
    expect(trips).toContain("<SectionHeader title={t('tripOffers')} />");
    expect(trips).toContain("<SectionHeader title={t('activeTrip')} />");
  });
});

// #378: Trips tab offline was a dead end — "Stay online" copy with no way
// to go online from that screen (switch only on Home/Profile).
describe('delivery Trips offline empty state (#378)', () => {
  it('explains going online and offers a one-tap Go online action', () => {
    expect(trips).toContain("hint={t('goOnlineHint')}");
    expect(trips).toContain("actionLabel={t('goOnline')}");
    expect(trips).toContain('useOnlineToggle');
    expect(trips).toContain('onAction={() => change(true)}');
  });
});

// #478: the online zero-offers empty state on Home and Trips is gated on the
// offers actually being known; the offline go-online state is not gated.
describe('delivery no-trips empty state gating (#478)', () => {
  const home = readFileSync(join(__dirname, '..', 'app', 'home.tsx'), 'utf8');
  it('Home gates the online empty state on noOffersKnown', () => {
    expect(home).toContain('noOffersKnown({');
    expect(home).toContain(') : noOffers ? (');
  });
  it('Trips gates the online empty state on noOffersKnown, offline action kept', () => {
    expect(trips).toContain('noOffersKnown({');
    expect(trips).toContain(') : noOffers ? (');
    expect(trips).toContain('onAction={() => change(true)}');
  });
});

// #609: the expanded report cards had no way back — an accidental tap on
// "Report another problem" / "Farmer not available" could only be escaped by
// submitting a report or leaving the trip. Both must offer Cancel that
// collapses the card and sends nothing.
describe('delivery trip report cards can be cancelled (#609)', () => {
  const trip = readFileSync(join(__dirname, '..', 'app', 'trip', '[id].tsx'), 'utf8');
  it('other-problem card cancels back to the collapsed button', () => {
    expect(trip).toContain('onPress={() => setShowOther(false)}');
  });
  it('farmer-unavailable card cancels back to the collapsed button', () => {
    expect(trip).toContain('onPress={() => setShowUnavailable(false)}');
  });
  it('both cancels use the existing translated cancel label', () => {
    expect(trip.match(/label=\{t\('cancel'\)\}/g)?.length).toBeGreaterThanOrEqual(3);
  });
});
