import { readFileSync } from 'fs';
import { join } from 'path';
import { mandalCardLabel } from './mandalCardLabel';

describe('mandalCardLabel (#695)', () => {
  it('announces mandal name and village count as one label', () => {
    expect(mandalCardLabel({
      name: 'Suryapet', villagesLabel: '32 villages',
    })).toBe('Suryapet · 32 villages');
  });

  it('announces the selected state, which was border/badge-only', () => {
    expect(mandalCardLabel({
      name: 'Suryapet', villagesLabel: '32 villages', selectedLabel: 'Selected',
    })).toBe('Suryapet · 32 villages · Selected');
  });

  it('keeps Telugu parts as rendered, with no English inserted', () => {
    const label = mandalCardLabel({
      name: 'Suryapet', villagesLabel: '32 ఊర్లు', selectedLabel: 'ఎంచుకున్నారు',
    });
    expect(label).toContain('32 ఊర్లు');
    expect(label).toContain('ఎంచుకున్నారు');
    expect(label).not.toContain('Selected');
  });

  it('omits empty/blank parts instead of announcing blank segments', () => {
    expect(mandalCardLabel({
      name: 'Suryapet', villagesLabel: '  ', selectedLabel: undefined,
    })).toBe('Suryapet');
  });

  it('location screen passes the label to the tappable mandal Card', () => {
    const src = readFileSync(join(__dirname, '..', 'app', 'location.tsx'), 'utf8');
    expect(src).toContain('accessibilityLabel={mandalCardLabel({');
    expect(src).toContain("villagesLabel: t('villagesCount', { count: m.villages.length })");
    expect(src).toContain("selectedLabel: mandal?.name === m.name ? t('selected') : undefined");
  });
});
