import { shouldRecentreMap } from './mapCentre';

// #538: the All-shops map only took the farmer point as initialRegion, so
// setting GPS/village while the map was mounted re-sorted the pins but
// left the viewport on the Suryapet fallback — nearest pins off-screen.
describe('shouldRecentreMap (#538)', () => {
  const suryapet = { lat: 17.1425, lng: 79.6214 };

  it('recentres when the farmer point moves to another town/mandal', () => {
    expect(shouldRecentreMap(suryapet, { lat: 16.9986, lng: 79.9741 })).toBe(true); // Kodad side
    expect(shouldRecentreMap(suryapet, { lat: 17.1425, lng: 79.7214 })).toBe(true);
  });

  it('does not recentre on re-render with the same centre', () => {
    expect(shouldRecentreMap(suryapet, { ...suryapet })).toBe(false);
  });

  it('does not yank a panned map back for GPS jitter', () => {
    // ~50 m of jitter: below the material-move threshold.
    expect(shouldRecentreMap(suryapet, { lat: 17.1429, lng: 79.6218 })).toBe(false);
  });

  it('never recentres on a non-finite centre', () => {
    expect(shouldRecentreMap(suryapet, { lat: Number.NaN, lng: 79.6 })).toBe(false);
    expect(shouldRecentreMap({ lat: Number.NaN, lng: 79.6 }, suryapet)).toBe(false);
  });
});
