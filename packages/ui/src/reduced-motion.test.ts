import { readFileSync } from 'fs';
import { join } from 'path';

// Epic #249: reduced-motion must be respected everywhere. Every entrance
// animation in the shared UI package has to be guarded by the component's
// useReducedMotion() result, and the success Modal must not fade either.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');

describe('reduced motion (packages/ui)', () => {
  it('every entering= animation is reduced-motion guarded', () => {
    const entrances = [...src.matchAll(/entering=\{([^}]*)\}/g)].map((m) => m[1]!);
    expect(entrances.length).toBeGreaterThan(0);
    for (const e of entrances) expect(e).toContain('reduced');
  });

  it('no unconditional Modal animationType', () => {
    for (const m of src.matchAll(/animationType=("[^"]*"|\{[^}]*\})/g)) {
      expect(m[1]).toContain('reduced');
    }
  });
});
