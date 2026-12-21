import { normaliseShopSales } from './client';

describe('normaliseShopSales (#351)', () => {
  it('maps the server shape and drops rows without a date', () => {
    const s = normaliseShopSales({
      from: '2026-12-15', to: '2026-12-21',
      days: [
        { date: '2026-12-20', orders: 2, sales_paise: 270000 },
        { date: '2026-12-21', orders: 1, sales_paise: 135000 },
        { orders: 9 },
      ],
      totals: { orders: 3, sales_paise: 405000 },
    });
    expect(s.days.map((d) => d.date)).toEqual(['2026-12-20', '2026-12-21']);
    expect(s.days[0]).toMatchObject({ orders: 2, salesPaise: 270000 });
    expect(s.totals).toEqual({ orders: 3, salesPaise: 405000 });
  });

  it('tolerates a broken response without inventing numbers', () => {
    const s = normaliseShopSales(null);
    expect(s.days).toEqual([]);
    expect(s.totals).toEqual({ orders: 0, salesPaise: 0 });
  });
});
