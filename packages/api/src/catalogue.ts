// Saved product catalogue for offline / slow-network use (#14).
//
// The live list comes from GET /products. When the network is down, times
// out or the server errors, screens fall back to the last list that loaded,
// and say so ("saved on …"). Shop prices and stock are never cached here:
// the #750 best-offer fields are stripped from every saved/fallback copy,
// so a stale price never poses as live; orders re-check price server-side.
import { create } from 'zustand';
import { ApiError, fetchProducts, isNetworkError, normaliseProduct } from './client';
import type { Product } from './types';

interface CatalogueState {
  products: Product[] | null;
  /** ms since epoch when `products` last loaded from the server. */
  savedAt: number | null;
  /** True while screens are showing the saved copy because the live load failed. */
  servedFromCache: boolean;
}
export const useCatalogue = create<CatalogueState>(() => ({
  products: null, savedAt: null, servedFromCache: false,
}));

const canFallBack = (e: unknown) =>
  isNetworkError(e) || (e instanceof ApiError && (e.status >= 500 || e.status === 429));

/** Copy without live best-offer prices (#750): saved/offline lists only. */
export const stripBestOffers = (products: Product[]): Product[] =>
  products.map((p) => (p.bestOffer ? { ...p, bestOffer: null } : p));

/**
 * Load the catalogue: live first; on a network/server failure return the
 * saved copy (if any) and mark it as served from cache. Client errors and an
 * empty cache still throw, so screens show their normal error state.
 */
export async function loadProducts(
  fetcher: () => Promise<Product[]> = fetchProducts, now: () => number = Date.now,
): Promise<Product[]> {
  try {
    const products = await fetcher();
    useCatalogue.setState({ products, savedAt: now(), servedFromCache: false });
    return products;
  } catch (e) {
    const { products } = useCatalogue.getState();
    if (canFallBack(e) && products && products.length > 0) {
      useCatalogue.setState({ servedFromCache: true });
      return stripBestOffers(products);
    }
    throw e;
  }
}

/** One product from the saved catalogue, for the product page offline. */
export function cachedProduct(id: string): Product | undefined {
  return useCatalogue.getState().products?.find((p) => p.id === id);
}

/** Restore a persisted copy. Untrusted: every row goes through normaliseProduct.
 *  Never replaces a list that already loaded live this launch. */
export function hydrateCatalogue(raw: unknown): void {
  const r = raw as { savedAt?: unknown; products?: unknown } | null;
  if (!r || typeof r !== 'object' || !Array.isArray(r.products)
    || typeof r.savedAt !== 'number' || !Number.isFinite(r.savedAt)) return;
  const cur = useCatalogue.getState();
  if (cur.savedAt !== null && cur.savedAt >= r.savedAt) return;
  const products = stripBestOffers(
    r.products.map(normaliseProduct).filter((p): p is Product => p !== null));
  if (products.length === 0) return;
  useCatalogue.setState({ products, savedAt: r.savedAt });
}
