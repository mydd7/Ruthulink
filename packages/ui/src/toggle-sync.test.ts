import { readFileSync } from 'fs';
import { join } from 'path';

// Issue #329: ToggleRow's knob springs, so the track colour and knob icon
// must follow the same spring progress (opacity only) instead of snapping
// to the final state in the render that starts the knob travelling.
const src = readFileSync(join(__dirname, 'index.tsx'), 'utf8');
const toggle = src.slice(src.indexOf('export function ToggleRow'), src.indexOf('export function PulseDot'));

describe('ToggleRow track/knob sync (#329)', () => {
  it('track colour is not flipped instantly by the value prop', () => {
    expect(toggle).not.toMatch(/backgroundColor:\s*value \?/);
  });

  it('accent track overlay opacity is driven by the knob spring progress', () => {
    expect(toggle).toMatch(/opacity:\s*progress\.value/);
  });

  it('knob icons crossfade with the same progress instead of swapping', () => {
    expect(toggle).not.toMatch(/name=\{value \? 'check' : 'close'\}/);
    expect(toggle).toMatch(/opacity:\s*1 - progress\.value/);
  });

  it('reduced motion snaps progress with no spring', () => {
    expect(toggle).toMatch(/reduced \?/);
  });
});
