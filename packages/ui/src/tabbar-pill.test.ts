import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #292 (Design v4 #290): TabBar's active pill must start under the
// active tab on first layout (deep-link/restore to a non-first tab) and
// snap on width-only changes; only a real tab switch springs. Motion
// explains the switch, not layout.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const tabBar = src.slice(src.indexOf('export function TabBar'), src.indexOf('export interface PromoSlide'));

describe('TabBar pill placement (#292)', () => {
  it('tracks previous placement so first layout can snap', () => {
    expect(tabBar).toMatch(/useRef<\{ idx: number; tabW: number \} \| null>\(null\)/);
  });

  it('snaps on first layout / same-tab width change / reduced motion, springs only on tab switch', () => {
    expect(tabBar).toMatch(/if \(!prev \|\| prev\.idx === idx \|\| reduced\) x\.value = target;/);
    expect(tabBar).toMatch(/else x\.value = withSpring\(target, SPRING_SOFT\);/);
  });

  it('does not spring unconditionally from x=0 on mount', () => {
    expect(tabBar).not.toMatch(/x\.value = reduced \? idx \* tabW : withSpring/);
  });
});
