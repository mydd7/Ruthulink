import { useRouter } from 'expo-router';

interface BackRouter {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: never) => void;
}

/**
 * Back that is never a dead tap (#470): with no navigation history
 * (deep link, web refresh, restored route) bare router.back() does
 * nothing, and the info routes have no tab bar — fall back instead.
 * Mirrors shop/delivery useGoBack in common-screens.
 */
export function goBackOr(router: BackRouter, fallback: string): void {
  try {
    if (router.canGoBack()) router.back();
    else router.replace(fallback as never);
  } catch {
    router.replace(fallback as never);
  }
}

export function useGoBack(fallback = '/profile'): () => void {
  const router = useRouter();
  return () => goBackOr(router, fallback);
}
