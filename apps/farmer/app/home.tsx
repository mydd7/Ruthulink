import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  Screen, AppHeader, Body, Caption, SectionHeader, Badge,
  EmptyState, SearchBar, CategoryTile, ShopCard,
  BottomActionBar, FadeInView, Icon, SkeletonProductGrid, ErrorState, Notice,
  SecondaryButton, showToast, tokens, AppText, AnimatedPressable, ProductBag,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  demoProducts, rupees, useSession, useDirectory, refreshDirectory, loadProducts, useCatalogue,
  fetchOrders, fetchProductShops, DEMO_MODE,
} from '@rythulink/api';
import {
  nearbyRealShops, locationLabel, farmerPoint, farmerPointIsApproximate, shopMetaLabel,
} from '../src/location';
import { shopStatusBadge, shopStatusMap, showDirectoryStaleNotice } from '../src/shopStatus';
import { shopCardA11yLabel } from '../src/shopCardLabel';
import { SavedCatalogueNotice } from '../src/SavedCatalogueNotice';
import { LocationBanner } from '../src/LocationBanner';
import { LanguageToggle } from '../src/LanguageToggle';
import { useFarmer, cartTotalPaise } from '../src/store';
import { CATEGORY_ICONS } from '../src/visuals';
import { ProductGrid } from '../src/ProductGrid';
import { useCartSwitchConfirm } from '../src/CartSwitchConfirm';
import { productMatchesQuery } from '../src/productSearch';
import { unitLabelKeys } from '../src/unitLabel';
import { buyAgainButtonLabel, buyAgainCardLabel, buyAgainProductName } from '../src/buyAgainLabel';
import {
  buyAgainItems, mostBoughtProducts, popularProducts, reorderOffer, topShops,
  type BuyAgainItem,
} from '../src/homeRanking';

const CATEGORIES = [
  ['straight', 'catStraight'], ['complex', 'catComplex'],
  ['water_soluble', 'catWaterSoluble'], ['micronutrient', 'catMicronutrient'],
  ['organic', 'catOrganic'], ['biofertiliser', 'catBiofertiliser'],
] as const;

/**
 * Home dashboard (Sathish, 2026-12-19), ordered how a farmer thinks:
 * repeat purchase first (his trusted shop/product), then shops near him,
 * then products. Guest/new farmer has no history, so nearest shops +
 * popular staples carry the home and Buy again simply does not appear.
 */
export default function Home() {
  const { t, lang } = useT();
  const router = useRouter();
  const session = useSession();
  const cart = useFarmer((s) => s.cart);
  const orders = useFarmer((s) => s.orders);
  const setOrders = useFarmer((s) => s.setOrders);
  const { requestAdd, cartSwitchDialog } = useCartSwitchConfirm();
  const loggedIn = useSession((s) => s.loggedIn);
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [reordering, setReordering] = useState<string | null>(null);
  // Synchronous in-flight guard (#488): state alone lands after re-render,
  // so a fast second tap could still slip through before disabled applies.
  const reorderingRef = useRef(false);

  // Live catalogue only: on failure show error+retry, never demo products
  // with demo prices that checkout would then try to order for real.
  const { data: products, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['products'],
    // Live list, or the saved copy when offline / the server fails (#14).
    queryFn: async () => (DEMO_MODE ? demoProducts : loadProducts()),
    placeholderData: () => (DEMO_MODE ? undefined : useCatalogue.getState().products ?? undefined),
  });
  // Purchase history drives Buy again / trusted shops / most bought.
  const ordersQuery = useQuery({
    queryKey: ['farmer-orders'],
    enabled: loggedIn && !DEMO_MODE,
    queryFn: () => fetchOrders(),
  });
  useEffect(() => {
    if (ordersQuery.data) setOrders(ordersQuery.data);
  }, [ordersQuery.data, setOrders]);
  // Live claimed/approved status so an unclaimed directory shop never
  // looks orderable. Failure means no status badge (never fake status)
  // plus a warning notice with retry (#532), so the stale top-10 list
  // does not look current.
  const directoryQuery = useQuery({
    queryKey: ['directory-shops'],
    enabled: !DEMO_MODE,
    // Also refreshes the shop list itself (pins, phones, new shops; #16).
    queryFn: refreshDirectory,
    staleTime: 5 * 60 * 1000,
  });
  const shopStatus = useMemo(
    () => shopStatusMap(directoryQuery.data), [directoryQuery.data]);

  const history = loggedIn ? orders : [];
  const buyAgain = useMemo(
    () => (products ? buyAgainItems(history, products) : []),
    [history, products],
  );
  const directoryShops = useDirectory((st) => st.shops);
  // #744: rank orderable (approved) shops first using the same live
  // status as the badges; no live status (demo/fetch failed) = undefined,
  // which keeps today's bought-then-nearest order.
  const shopsTop = useMemo(
    () => topShops(
      nearbyRealShops(session), history, 10,
      shopStatus.size
        ? new Set([...shopStatus].filter(([, s]) => s.approved).map(([id]) => id))
        : undefined,
    ),
    [session, history, directoryShops, shopStatus],
  );
  const mostBought = useMemo(
    () => (products ? mostBoughtProducts(history, products, 10) : []),
    [history, products],
  );
  const popular = useMemo(
    () => (products ? popularProducts(products, 10) : []),
    [products],
  );
  const searching = query.trim().length > 0;
  const searchResults = useMemo(() => {
    if (!searching || !products) return [];
    return products.filter((p) => productMatchesQuery(p, query))
      .sort((a, b) => Number(Boolean(b.brand)) - Number(Boolean(a.brand))
        || a.name.localeCompare(b.name))
      .slice(0, 10);
  }, [products, query, searching]);

  /**
   * One-tap reorder, safely: re-check the shop's current stock/price
   * before adding — never add at last order's stale price. If the shop
   * no longer stocks it, land on the product page to pick another shop.
   */
  const quickReorder = async (item: BuyAgainItem) => {
    if (reorderingRef.current) return; // double-tap / two-card race guard (#488)
    if (DEMO_MODE || item.product.availabilityOnly) {
      router.push(`/product/${item.product.id}`);
      return;
    }
    reorderingRef.current = true;
    setReordering(item.product.id);
    try {
      const offers = await fetchProductShops(item.product.id, farmerPoint(session));
      // Never add from a closed / out-of-stock / unpriced shop (#412):
      // checkout would reject it after the farmer thinks he reordered.
      const offer = reorderOffer(offers, item.shopId);
      if (!offer) {
        router.push(`/product/${item.product.id}`);
        return;
      }
      // #452: reorder may land on a different shop than the cart's —
      // confirm before that clears the cart; toast only on a real add.
      requestAdd(offer.shop.id, offer.shop.name, {
        productId: item.product.id, productName: item.product.name, productNameTe: item.product.nameTe,
        qty: Math.min(item.lastQty, offer.stock.qty),
        pricePaise: offer.stock.pricePaise, weightKg: item.product.weightKg,
        subsidised: item.product.subsidised, stockQty: offer.stock.qty,
      }, () => showToast(t('addedToCart', {
        name: lang === 'te' ? item.product.nameTe : item.product.name,
      }), 'cart-check'));
    } catch {
      router.push(`/product/${item.product.id}`);
    } finally {
      reorderingRef.current = false;
      setReordering(null);
    }
  };

  const statusBadge = (shopId: string) => {
    const badge = shopStatusBadge(shopStatus.get(shopId));
    return badge
      ? <Badge label={t(badge.labelKey)} tone={badge.tone} icon={badge.icon} /> : null;
  };

  return (
    <Screen
      onRefresh={() => {
        setRefreshing(true);
        Promise.allSettled([refetch(), ordersQuery.refetch(), directoryQuery.refetch()])
          .finally(() => setRefreshing(false));
      }}
      refreshing={refreshing || isRefetching}
      bottom={cart.length ? (
        <BottomActionBar
          totalLabel={`${t('cart')} · ${cart.reduce((n, l) => n + l.qty, 0)} ${t('items')}`}
          totalValue={`₹${rupees(cartTotalPaise(cart))}`}
          actionLabel={t('viewCart')} icon="cart-outline"
          onAction={() => router.push('/cart')}
        />
      ) : undefined}
    >
      <View style={{ gap: 12 }}>
        <View>
          {/* One location control (#254): the header chip opens the
              location screen; the separate full-width pill is gone so the
              nearby shops reach the first screen. */}
          <AppHeader
            eyebrow={locationLabel(t, session)}
            onEyebrowPress={() => router.push('/location')}
            eyebrowA11yLabel={`${t('changeLocation')}: ${locationLabel(t, session)}`}
            title={t('greeting')}
            subtitle={t('farmerHomeSub')}
            right={<LanguageToggle />}
          />
          <View style={{ marginTop: -30, marginHorizontal: 12 }}>
            <SearchBar label={t('searchProducts')} value={query} onChangeText={setQuery}
              placeholder={t('searchPlaceholder')} />
          </View>
        </View>
        <LocationBanner />
      </View>

      {searching ? (
        <View style={{ gap: 8, paddingTop: 8 }}>
          <SectionHeader title={t('searchResults')} actionLabel={t('viewAllProducts')}
            onAction={() => router.push(`/products?q=${encodeURIComponent(query.trim())}` as never)} />
          {isLoading ? <SkeletonProductGrid /> : null}
          <SavedCatalogueNotice />
          {isError ? <ErrorState message={t('networkError')} onRetry={() => { void refetch(); }} /> : null}
          {!isLoading && !isError && searchResults.length === 0
            ? (
              <EmptyState title={t('noProductsMatch')} kind="search"
                actionLabel={t('clearSearch')} actionIcon="close-circle-outline"
                onAction={() => setQuery('')} />
            ) : null}
          <ProductGrid products={searchResults} />
        </View>
      ) : (
        <>
          {buyAgain.length ? (
            <FadeInView index={1}>
              <SectionHeader title={t('buyAgain')} actionLabel={t('orderHistory')}
                onAction={() => router.push('/orders')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingVertical: 4, paddingRight: 4 }}>
                {buyAgain.map((item) => (
                  <View key={item.product.id} style={{
                    width: 252, backgroundColor: tokens.surface, borderWidth: 1,
                    borderColor: tokens.border, borderRadius: 24, padding: 14, gap: 8,
                  }}>
                    <AnimatedPressable
                      accessibilityLabel={buyAgainCardLabel({
                        name: buyAgainProductName(lang, item.product.name, item.product.nameTe),
                        fromShop: t('boughtFromShop', { shop: item.shopName }),
                        priceLabel: `₹${rupees(item.lastPricePaise)}`,
                        countLabel: t(unitLabelKeys(item.product.unit).count, { count: item.lastQty }),
                      })}
                      scaleTo={0.98}
                      onPress={() => router.push(`/product/${item.product.id}`)}>
                      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                        <ProductBag brand={item.product.brand} grade={item.product.grade}
                          weightKg={item.product.weightKg} size={64} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Body bold>{buyAgainProductName(lang, item.product.name, item.product.nameTe)}</Body>
                          <Caption>{t('boughtFromShop', { shop: item.shopName })}</Caption>
                          <Caption>{`₹${rupees(item.lastPricePaise)} · ${t(unitLabelKeys(item.product.unit).count, { count: item.lastQty })}`}</Caption>
                        </View>
                      </View>
                    </AnimatedPressable>
                    <AnimatedPressable
                      accessibilityLabel={buyAgainButtonLabel({
                        buyAgain: t('buyAgain'),
                        name: buyAgainProductName(lang, item.product.name, item.product.nameTe),
                        fromShop: t('boughtFromShop', { shop: item.shopName }),
                        priceLabel: `₹${rupees(item.lastPricePaise)}`,
                        countLabel: t(unitLabelKeys(item.product.unit).count, { count: item.lastQty }),
                      })}
                      disabled={reordering !== null}
                      scaleTo={0.97} onPress={() => { void quickReorder(item); }}>
                      <View style={{
                        minHeight: 48, borderRadius: 999, alignItems: 'center',
                        justifyContent: 'center', flexDirection: 'row', gap: 8,
                        backgroundColor: '#0B5D2E',
                        opacity: reordering !== null ? 0.6 : 1,
                      }}>
                        <Icon name="repeat" size={20} color="#FFFFFF" />
                        <AppText style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' }}>
                          {reordering === item.product.id ? t('loading') : t('buyAgain')}
                        </AppText>
                      </View>
                    </AnimatedPressable>
                  </View>
                ))}
              </ScrollView>
            </FadeInView>
          ) : null}

          <FadeInView index={2}>
            <SectionHeader title={t('nearbyShops')} actionLabel={t('viewAllShops')}
              onAction={() => router.push('/shops')} />
            {showDirectoryStaleNotice({ demoMode: DEMO_MODE, isError: directoryQuery.isError }) ? (
              <View style={{ gap: 8, paddingBottom: 4 }}>
                <Notice tone="warn" icon="alert-circle-outline">{t('networkError')}</Notice>
                <SecondaryButton label={t('retry')} icon="refresh"
                  disabled={directoryQuery.isRefetching}
                  onPress={() => { void directoryQuery.refetch(); }} />
              </View>
            ) : null}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingVertical: 4, paddingRight: 4 }}>
              {shopsTop.map(({ shop: s, boughtHere }, i) => (
                <ShopCard key={s.id} index={i} width={262} name={s.name}
                  meta={shopMetaLabel(t, s, farmerPointIsApproximate(session))}
                  accessibilityLabel={shopCardA11yLabel({
                    name: s.name,
                    meta: shopMetaLabel(t, s, farmerPointIsApproximate(session)),
                    statusLabel: (() => {
                      const badge = shopStatusBadge(shopStatus.get(s.id));
                      return badge ? t(badge.labelKey) : undefined;
                    })(),
                    boughtHereLabel: boughtHere ? t('youBoughtHere') : undefined,
                  })}
                  pills={(
                    <>
                      {/* Status first (#286): orderable honesty must be in
                          the first pill row even if pills wrap. */}
                      {statusBadge(s.id)}
                      {boughtHere
                        ? <Badge label={t('youBoughtHere')} tone="ok" icon="repeat" /> : null}
                      {s.phone && shopStatus.get(s.id)?.approved
                        ? <Badge label={t('callShop')} tone="neutral" icon="phone-outline" /> : null}
                    </>
                  )}
                  onPress={() => router.push(`/shop/${s.id}`)} />
              ))}
            </ScrollView>
            {/* #464: this is the district-wide directory total, not shops
                near the farmer — state it plainly, never "near you". */}
            <Caption>{t('shopsCount', { count: directoryShops.length })}</Caption>
          </FadeInView>

          <View style={{ gap: 4, paddingTop: 6 }}>
            <SectionHeader
              title={mostBought.length ? t('mostBought') : t('popularProducts')}
              actionLabel={t('viewAllProducts')}
              onAction={() => router.push('/products')} />
            {isLoading ? (
              <>
                <Notice tone="info" icon="cloud-outline">{t('serverWaking')}</Notice>
                <SkeletonProductGrid />
              </>
            ) : null}
            <SavedCatalogueNotice />
            {isError ? <ErrorState message={t('networkError')} onRetry={() => { void refetch(); }} /> : null}
            {!isLoading && !isError
              ? <ProductGrid products={mostBought.length ? mostBought : popular} /> : null}
          </View>

          <FadeInView index={3}>
            <SectionHeader title={t('categories')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 4, paddingVertical: 2 }}>
              {CATEGORIES.map(([key, label], i) => (
                <CategoryTile key={key} label={t(label)} icon={CATEGORY_ICONS[key] ?? 'apps'}
                  pastel={i} selected={false}
                  onPress={() => router.push(`/products?cat=${key}` as never)} />
              ))}
            </ScrollView>
          </FadeInView>
        </>
      )}
      {cartSwitchDialog}
    </Screen>
  );
}
