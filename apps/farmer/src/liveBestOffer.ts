import type { Product } from '@rythulink/api';

/**
 * The live offer a product card may show/add from (#750, slice of #723).
 * Only the server-computed best offer on the live /products list counts:
 * positive price, a real shop, stock on hand, never above MRP, and never
 * for availability-only urea. Anything else is null — the card then shows
 * MRP / "Price at shop" and opens the product page, exactly as before.
 * (Demo mode keeps its own demoStock path in ProductGrid.)
 */
export function liveBestOffer(p: Product): {
  pricePaise: number; shopId: string; shopName: string; stockQty: number;
} | null {
  const o = p.bestOffer;
  if (!o || p.availabilityOnly) return null;
  if (!(o.pricePaise > 0) || !o.shopId || !(o.stockQty > 0)) return null;
  if (p.mrpPaise !== null && o.pricePaise > p.mrpPaise) return null;
  return o;
}
