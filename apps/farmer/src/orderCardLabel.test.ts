import { readFileSync } from 'fs';
import { join } from 'path';
import { orderCardLabel } from './orderCardLabel';

describe('orderCardLabel (#599)', () => {
  it('announces shop, date, items, state, total and track action as one label', () => {
    expect(orderCardLabel({
      shop: 'Demo Kisan Agro Centre',
      date: '22 Dec, 10:30 am',
      items: 'Gromor Bharat DAP 50kg × 2, Urea × 1',
      state: 'Accepted',
      total: '₹2,680',
      track: 'Track order',
    })).toBe(
      'Demo Kisan Agro Centre · 22 Dec, 10:30 am · Gromor Bharat DAP 50kg × 2, Urea × 1'
      + ' · Accepted · ₹2,680 · Track order',
    );
  });

  it('keeps Telugu parts as rendered, with no English inserted', () => {
    const label = orderCardLabel({
      shop: 'Demo Kisan Agro Centre',
      date: '22 డిసెం',
      items: 'గ్రోమోర్ భారత్ DAP 50 కిలోలు × 2',
      state: 'అంగీకరించారు',
      total: '₹2,680',
      track: 'ఆర్డర్ ట్రాక్ చేయండి',
    });
    expect(label).toContain('గ్రోమోర్ భారత్ DAP 50 కిలోలు × 2');
    expect(label).toContain('ఆర్డర్ ట్రాక్ చేయండి');
    expect(label).not.toContain('Track order');
  });

  it('omits empty/blank parts instead of announcing blank segments', () => {
    expect(orderCardLabel({
      shop: 'Shop', date: '', items: '  ', state: 'Placed', total: '₹266.50', track: 'Track order',
    })).toBe('Shop · Placed · ₹266.50 · Track order');
  });

  it('orders screen passes the label to the tappable Card', () => {
    const src = readFileSync(join(__dirname, '..', 'app', 'orders.tsx'), 'utf8');
    expect(src).toContain('accessibilityLabel={orderCardLabel({');
    expect(src).toContain("track: t('trackOrder')");
  });
});
