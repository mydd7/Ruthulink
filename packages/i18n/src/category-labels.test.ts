import { en } from './en';
import { te } from './te';

// Epic #249 / issue #282: category tiles are 84dp wide with a 76dp label
// box at 13.5pt bold. A single unbreakable segment longer than ~11 chars
// exceeds that box ("Micronutrients" measures 96dp in Plus Jakarta Sans
// Bold) and breaks mid-word with no hyphen. Labels must therefore be made
// of short words, hyphenated where needed, in both languages.
const TILE_LABEL_KEYS = [
  'catStraight', 'catComplex', 'catWaterSoluble', 'catMicronutrient',
  'catOrganic', 'catBiofertiliser', 'catSeed', 'catTools',
] as const;

describe('category tile labels fit the tile (issue #282)', () => {
  it('no English label segment is too long for the 76dp label box', () => {
    for (const key of TILE_LABEL_KEYS) {
      for (const segment of en[key].split(/[\s-]+/)) {
        expect(segment.length).toBeLessThanOrEqual(11);
      }
    }
  });

  it('telugu labels exist for every tile key', () => {
    for (const key of TILE_LABEL_KEYS) expect(te[key].length).toBeGreaterThan(0);
  });
});
