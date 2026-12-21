import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  Screen, AppHeader, SearchBar, CategoryTile, EmptyState, ErrorState,
  Notice, SkeletonProductGrid, BottomActionBar,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { demoProducts, loadProducts, useCatalogue, rupees, DEMO_MODE } from '@rythulink/api';
import { SavedCatalogueNotice } from '../src/SavedCatalogueNotice';
import { ProductGrid } from '../src/ProductGrid';
import { productMatchesQuery } from '../src/productSearch';
import { useFarmer, cartTotalPaise } from '../src/store';
import { CATEGORY_ICONS } from '../src/visuals';

const CATEGORIES = [
  ['all', 'allProducts'], ['straight', 'catStraight'], ['complex', 'catComplex'],
  ['water_soluble', 'catWaterSoluble'], ['micronutrient', 'catMicronutrient'],
  ['organic', 'catOrganic'], ['biofertiliser', 'catBiofertiliser'],
] as const;

/** Full catalogue: every product, searchable by brand/grade/name. */
export default function Products() {
  const { t } = useT();
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; cat?: string }>();
  const cart = useFarmer((s) => s.cart);
  const [query, setQuery] = useState(params.q ?? '');
  const [cat, setCat] = useState<string>(params.cat ?? 'all');
  const [refreshing, setRefreshing] = useState(false);

  const { data: products, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['products'],
    // Live list, or the saved copy when offline / the server fails (#14).
    queryFn: async () => (DEMO_MODE ? demoProducts : loadProducts()),
    placeholderData: () => (DEMO_MODE ? undefined : useCatalogue.getState().products ?? undefined),
  });

  const filtered = useMemo(() => {
    const list = (products ?? []).filter((p) =>
      (cat === 'all' || p.category === cat) && productMatchesQuery(p, query));
    // Branded shelf products first — farmers ask by brand.
    return [...list].sort((a, b) =>
      Number(Boolean(b.brand)) - Number(Boolean(a.brand)) || a.name.localeCompare(b.name));
  }, [products, cat, query]);

  return (
    <Screen
      refreshing={refreshing || isRefetching}
      onRefresh={() => { setRefreshing(true); refetch().finally(() => setRefreshing(false)); }}
      bottom={cart.length ? (
        <BottomActionBar
          totalLabel={`${t('cart')} · ${cart.reduce((n, l) => n + l.qty, 0)} ${t('items')}`}
          totalValue={`₹${rupees(cartTotalPaise(cart))}`}
          actionLabel={t('viewCart')} icon="cart-outline"
          onAction={() => router.push('/cart')}
        />
      ) : undefined}
    >
      <AppHeader title={t('allProducts')}
        subtitle={products ? t('productsCount', { count: filtered.length }) : undefined} />
      <SearchBar label={t('searchProducts')} value={query} onChangeText={setQuery}
        placeholder={t('searchPlaceholder')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 4, paddingVertical: 2 }}>
        {CATEGORIES.map(([key, label], i) => (
          <CategoryTile key={key} label={t(label)} icon={CATEGORY_ICONS[key] ?? 'apps'}
            pastel={i} selected={cat === key} onPress={() => setCat(key)} />
        ))}
      </ScrollView>
      {isLoading ? (
        <>
          <Notice tone="info" icon="cloud-outline">{t('serverWaking')}</Notice>
          <SkeletonProductGrid />
        </>
      ) : null}
      <SavedCatalogueNotice />
      {isError ? <ErrorState message={t('networkError')} onRetry={() => { void refetch(); }} /> : null}
      {!isLoading && !isError && filtered.length === 0 ? (
        <EmptyState title={t('noProductsMatch')} kind="search"
          {...(query !== '' || cat !== 'all' ? {
            actionLabel: t('clearSearch'), actionIcon: 'close-circle-outline' as const,
            onAction: () => { setQuery(''); setCat('all'); },
          } : {})} />
      ) : null}
      <View>
        <ProductGrid products={filtered} />
      </View>
    </Screen>
  );
}
