import { readFileSync } from 'fs';
import { join } from 'path';
import { historyKnown, showHistoryEmpty } from './history-state';

// #490: History claimed "No trips right now" and ₹0 earned while the first
// live trips fetch was still loading (or had errored with nothing known).
describe('delivery History loading/error honesty (#490)', () => {
  const base = { demoMode: false, knownOrders: 0, isLoading: false, isError: false };

  it('past trips are unknown while the first fetch loads or errors empty', () => {
    expect(historyKnown({ ...base, isLoading: true })).toBe(false);
    expect(historyKnown({ ...base, isError: true })).toBe(false);
    expect(showHistoryEmpty({ ...base, isLoading: true, pastCount: 0 })).toBe(false);
    expect(showHistoryEmpty({ ...base, isError: true, pastCount: 0 })).toBe(false);
  });

  it('empty claim is allowed once settled, known, or in demo mode', () => {
    expect(historyKnown(base)).toBe(true);
    expect(showHistoryEmpty({ ...base, pastCount: 0 })).toBe(true);
    expect(showHistoryEmpty({ ...base, isError: true, knownOrders: 3, pastCount: 0 })).toBe(true);
    expect(showHistoryEmpty({ ...base, demoMode: true, isLoading: true, pastCount: 0 })).toBe(true);
  });

  it('never claims empty when past trips exist', () => {
    expect(showHistoryEmpty({ ...base, pastCount: 2 })).toBe(false);
  });

  it('History screen gates the empty state and earnings fallback on it', () => {
    const history = readFileSync(join(__dirname, '..', 'app', 'history.tsx'), 'utf8');
    expect(history).toContain('showHistoryEmpty({');
    expect(history).toContain('historyKnown({');
    expect(history).not.toContain('past.length === 0 ? (');
  });
});
