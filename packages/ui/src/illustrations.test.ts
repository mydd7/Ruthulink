import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #317: the farmer order-tracking route dot must rest at the real
// (state-derived) progress. It used to loop from progress to progress+0.22
// and back forever, implying the driver was moving even before a driver
// had accepted. Motion explains a state change; it must not invent one.
const src = readFileSync(join(__dirname, 'illustrations.tsx'), 'utf8');
const routeArt = src.slice(
  src.indexOf('export function RouteArt'),
  src.indexOf('function Bar('),
);

describe('RouteArt honest progress (#317)', () => {
  it('does not loop or overshoot the real progress', () => {
    expect(routeArt).not.toContain('withRepeat');
    expect(routeArt).not.toMatch(/progress\s*\+\s*0\./);
  });

  it('animates the dot to the actual progress value', () => {
    expect(routeArt).toMatch(/withTiming\(progress|withSpring\(progress/);
  });

  it('snaps to progress under reduced motion', () => {
    expect(routeArt).toMatch(/reduced[^;]*t\.value = progress/);
  });
});
