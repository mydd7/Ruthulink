// Deterministic ProductBag text layout.
//
// Sathish's 2026-12-22 device screenshot showed the old fixed fonts wrapping
// FACTAMFOS and 20:20:0:13 inside an 80dp card bag, with the centred body
// overflowing into the brand band. The bag therefore reserves the same
// two-line brand band and grade box on every card, and chooses font sizes
// from conservative text-width estimates instead of hoping native
// adjustsFontSizeToFit (unavailable on web) rescues an over-wide token.

export interface ProductBagLayout {
  compact: boolean;
  width: number;
  height: number;
  bandHeight: number;
  bodyHeight: number;
  footerHeight: number;
  brandFontSize: number;
  brandLineHeight: number;
  brandLines: number;
  brandTextWidth: number;
  brandLongestSegmentWidth: number;
  gradeFontSize: number;
  gradeLineHeight: number;
  gradeBoxHeight: number;
  gradeLines: number;
  gradeTextWidth: number;
  gradeLongestSegmentWidth: number;
  weightFontSize: number;
  weightLineHeight: number;
  showWeight: boolean;
  bodyContentHeight: number;
}

interface Segment {
  text: string;
  spaceBefore: boolean;
}

function charEm(ch: string): number {
  if (/[0-9]/.test(ch)) return 0.6;
  if (ch === ' ') return 0.32;
  if (ch === 'I' || ch === 'i' || ch === 'l') return 0.3;
  if (ch === 'J' || ch === 'j') return 0.42;
  if (ch === 'M' || ch === 'm') return 0.9;
  if (ch === 'W' || ch === 'w') return 0.94;
  if (ch === 'F' || ch === 'f') return 0.46;
  if (ch === 'T' || ch === 't') return 0.52;
  if (ch === 'r') return 0.4;
  if (/[A-Z]/.test(ch)) return 0.72;
  if (/[a-z]/.test(ch)) return 0.56;
  if (ch === ':' || ch === ';') return 0.34;
  if (ch === '.' || ch === ',') return 0.3;
  if (ch === '-' || ch === '(' || ch === ')') return 0.38;
  if (ch === '/') return 0.36;
  if (ch === '%') return 0.84;
  if (ch === '+') return 0.58;
  if (ch === '~') return 0.55;
  if (ch === '&') return 0.72;
  return 0.62;
}

/** Conservative bold-text width estimate, in ems. */
export function estimateBagTextEm(text: string): number {
  return [...text].reduce((sum, ch) => sum + charEm(ch), 0) * 1.05;
}

function segmentsFor(text: string): Segment[] {
  const words = text.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  const segments: Segment[] = [];
  words.forEach((word, wordIndex) => {
    // A hyphen is an intentional break opportunity (P-solubilising); a
    // numeric grade has no spaces/hyphens, so it remains one segment and
    // can never be split mid-token by the sizing logic.
    const parts = word.match(/[^-]+-?/g) ?? [word];
    parts.forEach((part, partIndex) => {
      segments.push({ text: part, spaceBefore: wordIndex > 0 && partIndex === 0 });
    });
  });
  return segments;
}

function wrappedLines(text: string, fontSize: number, width: number): number {
  const segments = segmentsFor(text);
  if (!segments.length) return 0;
  let lines = 1;
  let lineWidth = 0;
  for (const segment of segments) {
    const segmentWidth = estimateBagTextEm(segment.text) * fontSize;
    const spaceWidth = segment.spaceBefore && lineWidth > 0 ? charEm(' ') * 1.05 * fontSize : 0;
    if (lineWidth > 0 && lineWidth + spaceWidth + segmentWidth > width) {
      lines += 1;
      lineWidth = segmentWidth;
    } else {
      lineWidth += spaceWidth + segmentWidth;
    }
  }
  return lines;
}

function longestSegmentWidth(text: string, fontSize: number): number {
  return Math.max(0, ...segmentsFor(text).map((s) => estimateBagTextEm(s.text) * fontSize));
}

function chooseFontSize(
  text: string,
  width: number,
  cap: number,
  minimum: number,
  maxLines: number,
): { fontSize: number; lines: number; longestSegmentWidth: number } {
  for (let fontSize = cap; fontSize >= minimum; fontSize -= 0.25) {
    const longest = longestSegmentWidth(text, fontSize);
    const lines = wrappedLines(text, fontSize, width);
    if (longest <= width && lines <= maxLines) {
      return { fontSize, lines, longestSegmentWidth: longest };
    }
  }
  return {
    fontSize: minimum,
    lines: wrappedLines(text, minimum, width),
    longestSegmentWidth: longestSegmentWidth(text, minimum),
  };
}

export function productBagLayout({
  brand,
  grade,
  weightKg,
  size = 104,
}: {
  brand?: string;
  grade?: string;
  weightKg?: number;
  size?: number;
}): ProductBagLayout {
  const compact = size <= 64;
  const width = size * (compact ? 1 : 0.96);
  const height = size * 0.98;
  const bandHeight = size * (compact ? 0.24 : 0.325);
  const footerHeight = Math.max(4, size * 0.055);
  const bodyHeight = height - bandHeight - footerHeight;

  const brandText = (brand || 'Fertiliser').trim();
  const brandTextWidth = width - 10;
  const brandChoice = compact
    ? { fontSize: 0, lines: 0, longestSegmentWidth: 0 }
    : chooseFontSize(
      brandText,
      brandTextWidth,
      size * 0.125,
      Math.max(7, size * 0.075),
      2,
    );

  const gradeText = (grade || '').trim();
  const gradeTextWidth = width - (compact ? 2 : 8);
  const gradeCap = compact ? size * 0.24 : size * 0.15;
  const gradeChoice = chooseFontSize(
    gradeText,
    gradeTextWidth,
    gradeCap,
    compact ? 4.5 : Math.max(7, size * 0.075),
    compact ? 1 : 2,
  );

  const brandLineHeight = brandChoice.fontSize * 1.12;
  const gradeLineHeight = gradeChoice.fontSize * 1.12;
  // Reserve the full two-line grade box even for one-line grades so the
  // divider and weight line sit at the same height on neighbouring cards.
  const gradeBoxHeight = compact ? gradeLineHeight : gradeCap * 1.12 * 2;
  const weightFontSize = Math.min(Math.max(9, size * 0.105), gradeChoice.fontSize);
  const weightLineHeight = weightFontSize * 1.15;
  const showWeight = !compact && Boolean(weightKg);
  const dividerHeight = compact ? 3 : 3;
  const bodyContentHeight = gradeBoxHeight + 2 + dividerHeight
    + (showWeight ? 2 + weightLineHeight : 0);

  return {
    compact,
    width,
    height,
    bandHeight,
    bodyHeight,
    footerHeight,
    brandFontSize: brandChoice.fontSize,
    brandLineHeight,
    brandLines: brandChoice.lines,
    brandTextWidth,
    brandLongestSegmentWidth: brandChoice.longestSegmentWidth,
    gradeFontSize: gradeChoice.fontSize,
    gradeLineHeight,
    gradeBoxHeight,
    gradeLines: gradeChoice.lines,
    gradeTextWidth,
    gradeLongestSegmentWidth: gradeChoice.longestSegmentWidth,
    weightFontSize,
    weightLineHeight,
    showWeight,
    bodyContentHeight,
  };
}
