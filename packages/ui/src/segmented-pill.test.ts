import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #313 (Design v4 #290): SegmentedControl's pill must start under the
// selected segment on first layout (checkout defaulting to Delivery) and
// snap on width-only changes; only a real selection switch springs. Motion
// explains the switch, not layout. Same defect class as TabBar #292.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const seg = src.slice(
  src.indexOf('export function SegmentedControl'),
  src.indexOf('/** Spring toggle switch'),
);

describe('SegmentedControl pill placement (#313)', () => {
  it('tracks previous placement so first layout can snap', () => {
    expect(seg).toMatch(/useRef<\{ idx: number; segW: number \} \| null>\(null\)/);
  });

  it('snaps on first layout / same-selection width change / reduced motion, springs only on switch', () => {
    expect(seg).toMatch(/if \(!prev \|\| prev\.idx === idx \|\| reduced\) x\.value = target;/);
    expect(seg).toMatch(/else x\.value = withSpring\(target, SPRING_SOFT\);/);
  });

  it('does not spring unconditionally from x=0 on mount', () => {
    expect(seg).not.toMatch(/x\.value = reduced \? idx \* segW : withSpring/);
  });
});
