// #691: several Stock rows can be expanded at once, so the quantity
// stepper must announce which product it changes — generic
// "Decrease/Increase quantity" + raw number is ambiguous and risks the
// owner editing the wrong product's stock. Existing i18n keys only.
export function stockStepperLabels(
  productName: string,
  qty: number,
  t: (key: 'decreaseQty' | 'increaseQty' | 'quantity') => string,
): { decreaseLabel: string; increaseLabel: string; valueLabel: string } {
  return {
    decreaseLabel: `${productName}: ${t('decreaseQty')}`,
    increaseLabel: `${productName}: ${t('increaseQty')}`,
    valueLabel: `${productName}: ${t('quantity')} ${qty}`,
  };
}
