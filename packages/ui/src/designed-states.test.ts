import { readFileSync } from 'fs';
import { join } from 'path';

// Design v4 (#291 under #290): empty/error/loading states are designed, not
// plain. An empty screen offers one next step, the action sits outside the
// entrance animation so it can never swallow a tap, and skeletons shimmer
// with a transform-only sweep that reduced motion turns fully static.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const empty = src.slice(src.indexOf('export function EmptyState'), src.indexOf('export function ErrorState'));
const error = src.slice(src.indexOf('export function ErrorState'), src.indexOf('function SkeletonShell'));
const skeleton = src.slice(src.indexOf('function SkeletonShell'), src.indexOf('/** Big selectable language cards'));
const grid = src.slice(src.indexOf('export function SkeletonProductGrid'), src.indexOf('const s = StyleSheet.create'));

describe('designed states (packages/ui)', () => {
  it('empty state has a layered scene and an optional action', () => {
    expect(empty).toContain('StateScene');
    expect(empty).toContain('actionLabel');
    expect(empty).toContain('PrimaryButton');
  });

  it('empty/error actions render outside the entrance animation', () => {
    for (const block of [empty, error]) {
      expect(block.indexOf('</Animated.View>')).toBeGreaterThan(-1);
      expect(block.indexOf('PrimaryButton')).toBeGreaterThan(block.indexOf('</Animated.View>'));
    }
  });

  it('error state uses the scene language with a prominent retry', () => {
    expect(error).toContain('StateScene');
    expect(error).toContain("t('retry')");
  });

  it('skeleton shimmer is transform-only and reduced-motion static', () => {
    expect(skeleton).toContain('translateX');
    expect(skeleton).toContain('if (reduced) return;');
    expect(skeleton).toContain('!reduced && width > 0');
    expect(skeleton).not.toContain('withSequence');
  });

  it('product-grid skeleton matches the real card shape', () => {
    expect(grid).toContain('SkeletonShell');
    expect(grid).toContain('skelAddPill');
    expect(grid).toContain('height: 104');
  });
});
