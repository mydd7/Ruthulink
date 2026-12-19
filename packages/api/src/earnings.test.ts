import { normaliseEarnings } from './client';

describe('normaliseEarnings (#44)', () => {
  it('maps the server shape and drops rows without a date', () => {
    const e = normaliseEarnings({
      from: '2026-12-13', to: '2026-12-19',
      days: [
        { date: '2026-12-18', trips: 1, earned_paise: 15000, received_paise: 15000, pending_paise: 0, cash_paise: 15000, upi_paise: 0 },
        { date: '2026-12-19', trips: 2, earned_paise: 30000, received_paise: 15000, pending_paise: 15000, cash_paise: 0, upi_paise: 15000 },
        { trips: 9 },
      ],
      totals: { trips: 3, earned_paise: 45000, received_paise: 30000, pending_paise: 15000, cash_paise: 15000, upi_paise: 15000 },
    });
    expect(e.days.map((d) => d.date)).toEqual(['2026-12-18', '2026-12-19']);
    expect(e.days[1]).toMatchObject({ trips: 2, earnedPaise: 30000, pendingPaise: 15000, upiPaise: 15000 });
    expect(e.totals).toEqual({ trips: 3, earnedPaise: 45000, receivedPaise: 30000, pendingPaise: 15000, cashPaise: 15000, upiPaise: 15000 });
  });

  it('tolerates a broken response without inventing numbers', () => {
    const e = normaliseEarnings(null);
    expect(e.days).toEqual([]);
    expect(e.totals.earnedPaise).toBe(0);
  });
});
