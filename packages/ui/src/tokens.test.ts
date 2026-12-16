import { tokens } from './tokens-only';
function luminance(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};
describe('design tokens (warm harvest v3)', () => {
  it('accents pass 4.5:1 with white text (sunlight)', () => {
    for (const accent of Object.values(tokens.accents)) expect(contrast(accent, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });
  it('both button-gradient stops pass 4.5:1 with white labels', () => {
    for (const theme of Object.values(tokens.themes)) {
      for (const stop of theme.button) expect(contrast(stop, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('hero gradient deep+mid stops pass 4.5:1; bright end is large-text decoration >=3:1', () => {
    for (const theme of Object.values(tokens.themes)) {
      expect(contrast(theme.gradient[0], '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.gradient[1], '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.gradient[2], '#FFFFFF')).toBeGreaterThanOrEqual(3);
    }
  });
  it('ink on canvas passes 7:1, muted passes 4.5:1', () => {
    expect(contrast(tokens.ink, tokens.bg)).toBeGreaterThanOrEqual(7);
    expect(contrast(tokens.ink, tokens.bgWarm)).toBeGreaterThanOrEqual(7);
    expect(contrast(tokens.muted, tokens.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens.muted, tokens.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('pastel tile inks and semantic pairs pass 4.5:1', () => {
    for (const p of tokens.pastels) expect(contrast(p.ink, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens.okInk, tokens.okBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens.warnInk, tokens.warnBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens.danger, tokens.dangerBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens.ink, tokens.amber)).toBeGreaterThanOrEqual(4.5);
    for (const theme of Object.values(tokens.themes)) {
      expect(contrast(theme.tintInk, theme.tint)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('v3 typography + motion tokens are complete', () => {
    for (const script of [tokens.fonts.latin, tokens.fonts.telugu]) {
      expect(Object.keys(script).sort()).toEqual(['bold', 'extrabold', 'regular', 'semibold']);
    }
    expect(tokens.motion.pressScale).toBeLessThan(1);
    expect(tokens.motion.durationBase).toBeGreaterThan(tokens.motion.durationFast);
    expect(tokens.motion.spring.stiffness).toBeGreaterThan(0);
  });
  it('targets stay >=48dp and cards are generously rounded', () => {
    expect(tokens.minTarget).toBeGreaterThanOrEqual(48);
    expect(tokens.radius).toBeGreaterThanOrEqual(20);
  });
});
