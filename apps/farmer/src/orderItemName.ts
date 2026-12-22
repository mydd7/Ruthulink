import { cartLineDisplayName } from './store';

/**
 * Name to show for an order item (#448). The server order item carries
 * only the English product_name snapshot, so in TE mode resolve the
 * Telugu name from the live/saved catalogue first, then the demo
 * catalogue (demo ids never match live lines, #325). Unknown product or
 * missing nameTe falls back to the server English name — never blank,
 * never invented. EN mode is unchanged.
 */
export function orderItemDisplayName(
  item: { productId: string; productName: string },
  lang: string,
  catalogue?: readonly { id: string; nameTe?: string }[] | null,
  demoCatalogue?: readonly { id: string; nameTe?: string }[],
): string {
  const nameTe = catalogue?.find((p) => p.id === item.productId)?.nameTe
    || demoCatalogue?.find((p) => p.id === item.productId)?.nameTe;
  return cartLineDisplayName(item, lang, nameTe || undefined);
}
