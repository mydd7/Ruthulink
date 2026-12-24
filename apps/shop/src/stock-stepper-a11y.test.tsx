import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render, screen } from '@testing-library/react-native';
import { Stepper, ThemeProvider } from '@rythulink/ui';
import { stockStepperLabels } from './stock-stepper-a11y';

// #691: the Stock quantity stepper announced only generic
// "Decrease/Increase quantity" + raw number. Several rows can be expanded
// at once, so a screen-reader owner could not tell which product's stock
// the stepper would change.
describe('stock quantity stepper labels (#691)', () => {
  it('composes product-specific EN labels from existing keys', () => {
    const t = (key: string) => ({
      decreaseQty: 'Decrease quantity',
      increaseQty: 'Increase quantity',
      quantity: 'Quantity',
    } as Record<string, string>)[key] ?? key;
    expect(stockStepperLabels('DAP 18:46:0', 12, t)).toEqual({
      decreaseLabel: 'DAP 18:46:0: Decrease quantity',
      increaseLabel: 'DAP 18:46:0: Increase quantity',
      valueLabel: 'DAP 18:46:0: Quantity 12',
    });
  });

  it('composes product-specific TE labels from existing keys', () => {
    const t = (key: string) => ({
      decreaseQty: 'పరిమాణం తగ్గించండి',
      increaseQty: 'పరిమాణం పెంచండి',
      quantity: 'పరిమాణం',
    } as Record<string, string>)[key] ?? key;
    expect(stockStepperLabels('డీఏపీ', 0, t)).toEqual({
      decreaseLabel: 'డీఏపీ: పరిమాణం తగ్గించండి',
      increaseLabel: 'డీఏపీ: పరిమాణం పెంచండి',
      valueLabel: 'డీఏపీ: పరిమాణం 0',
    });
  });

  it('stepper announces the product, not the generic quantity labels', async () => {
    await render(
      <ThemeProvider accent="shop">
        <Stepper value={12} min={0} max={999} onChange={() => undefined} compact
          decreaseLabel="DAP 18:46:0: Decrease quantity"
          increaseLabel="DAP 18:46:0: Increase quantity"
          valueLabel="DAP 18:46:0: Quantity 12" />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('DAP 18:46:0: Decrease quantity')).toBeTruthy();
    expect(screen.getByLabelText('DAP 18:46:0: Increase quantity')).toBeTruthy();
    expect(screen.getByLabelText('DAP 18:46:0: Quantity 12')).toBeTruthy();
    expect(screen.queryByLabelText('Decrease quantity')).toBeNull();
    expect(screen.queryByLabelText('12')).toBeNull();
  });

  it('stock.tsx wires the composed labels into the quantity stepper', () => {
    const src = readFileSync(join(__dirname, '..', 'app', 'stock.tsx'), 'utf8');
    expect(src).toContain('stockStepperLabels(productName(row.product), row.qty, t)');
    expect(src).toContain('decreaseLabel={stepperLabels.decreaseLabel}');
    expect(src).toContain('increaseLabel={stepperLabels.increaseLabel}');
    expect(src).toContain('valueLabel={stepperLabels.valueLabel}');
  });
});
