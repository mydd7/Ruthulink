import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated, {
  interpolate, useAnimatedScrollHandler, useAnimatedStyle,
  useReducedMotion, useSharedValue,
} from 'react-native-reanimated';
import {
  Screen, AppHeader, Card, Body, SectionHeader, Badge,
  EmptyState, Row, SearchBar, CategoryTile, ProductCard, ShopCard,
  PromoCarousel, BottomActionBar, FadeInView, Icon, SkeletonProductGrid, ErrorState, Notice,
  showToast, tokens, AppText, AnimatedPressable,
} from '@rythulink/ui';
import { useT, type TranslationKey } from '@rythulink/i18n';
import {
  demoProducts, demoShops, demoStock, rupees, shopVisible,
  useSession, REAL_SHOPS, fetchProducts, DEMO_MODE, type Product,
} from '@rythulink/api';
import { nearbyRealShops, distanceLabel, locationLabel } from '../src/location';
import { LocationBanner } from '../src/LocationBanner';
import { useFarmer, cartTotalPaise } from '../src/store';
import { CATEGORY_ICONS, pastelFor, seedFor } from '../src/visuals';

const CATEGORIES = [
  ['all', 'allProducts'], ['straight', 'catStraight'], ['complex', 'catComplex'],
  ['water_soluble', 'catWaterSoluble'], ['micronutrient', 'catMicronutrient'],
  ['organic', 'catOrganic'], ['biofertiliser', 'catBiofertiliser'],
] as const;

export default function Home() {
  const { t, lang } = useT();
  const router = useRouter();
  const session = useSession();
  const cart = useFarmer((s) => s.cart);
  const orders = useFarmer((s) => s.orders);
  const loggedIn = useSession((s) => s.loggedIn);
  const addToCart = useFarmer((s) => s.addToCart);
  const setQty = useFarmer((s) => s.setQty);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [bestFirst, setBestFirst] = useState(false);
  const reduced = useReducedMotion();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y; });
  // Parallax/shrink hero: gentle translate + scale as the list scrolls.
  const heroStyle = useAnimatedStyle(() => reduced ? {} : ({
    transform: [
      { translateY: interpolate(scrollY.value, [0, 220], [0, 34], 'clamp') },
      { scale: interpolate(scrollY.value, [0, 220], [1, 0.965], 'clamp') },
    ],
    opacity: interpolate(scrollY.value, [0, 320], [1, 0.82], 'clamp'),
  }));

  // Live catalogue only: on failure show error+retry, never demo products
  // with demo prices that checkout would then try to order for real.
  const { data: products, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['products'],
    queryFn: async () => (DEMO_MODE ? demoProducts : fetchProducts()),
  });
  const visibleShops = demoShops.filter((s) => shopVisible(s.authorisationExpiry, s.approved));
  const realShops = nearbyRealShops(session);
  const filtered = useMemo(() => {
    const list = (products ?? []).filter((p) =>
      (cat === 'all' || p.category === cat) &&
      (!query || (p.brand ?? '').toLowerCase().includes(query.toLowerCase()) || (p.grade ?? '').toLowerCase().includes(query.toLowerCase()) || p.name.toLowerCase().includes(query.toLowerCase()) || p.nameTe.includes(query)));
    // Branded shelf products first — farmers ask by brand (Gromor, IFFCO…).
    const shelf = [...list].sort((a, b) =>
      Number(Boolean(b.brand)) - Number(Boolean(a.brand)) || a.name.localeCompare(b.name));
    return bestFirst ? shelf.sort((a, b) => (b.mrpPaise ?? -1) - (a.mrpPaise ?? -1)) : shelf;
  }, [products, cat, query, bestFirst]);

  const bestOffer = (productId: string) => {
    if (!DEMO_MODE) return null;
    const offers = demoStock
      .filter((st) => st.productId === productId && !st.outOfStock && st.qty > 0 &&
        visibleShops.some((s) => s.id === st.shopId))
      .sort((a, b) => a.pricePaise - b.pricePaise);
    if (!offers.length) return null;
    const stock = offers[0]!;
    return { stock, shop: visibleShops.find((s) => s.id === stock.shopId)! };
  };
  const cartQty = (productId: string) => cart.find((l) => l.productId === productId)?.qty ?? 0;

  const addProduct = (p: Product) => {
    const offer = bestOffer(p.id);
    if (!offer) { router.push(`/product/${p.id}`); return; }
    addToCart(offer.shop.id, offer.shop.name, {
      productId: p.id, productName: p.name, qty: 1,
      pricePaise: offer.stock.pricePaise, weightKg: p.weightKg, subsidised: p.subsidised,
    });
    showToast(t('addedToCart', { name: lang === 'te' ? p.nameTe : p.name }), 'cart-check');
  };

  const header = (
    <View style={{ gap: 12, paddingBottom: 4 }}>
      <Animated.View style={heroStyle}>
        <AppHeader
          eyebrow={`${t('deliveringTo')} · ${locationLabel(t, session)}`}
          title={t('greeting')}
          subtitle={t('farmerHomeSub')}
        />
        <View style={{ marginTop: -30, marginHorizontal: 12 }}>
          <SearchBar label={t('searchProducts')} value={query} onChangeText={setQuery}
            placeholder={t('searchPlaceholder')} />
        </View>
      </Animated.View>
      <AnimatedPressable accessibilityLabel={t('changeLocation')} scaleTo={0.98}
        onPress={() => router.push('/location')}>
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 10,
          backgroundColor: '#123524', borderRadius: 999,
          paddingVertical: 12, paddingHorizontal: 18, minHeight: 52,
        }}>
          <Icon name="map-marker" size={22} color="#C6F16D" />
          <AppText style={{ flex: 1, color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>
            {locationLabel(t, session)}
          </AppText>
          <AppText style={{ color: '#C6F16D', fontSize: 15, fontWeight: '800' }}>
            {t('changeLocation')}
          </AppText>
        </View>
      </AnimatedPressable>
      <View style={{
        flexDirection: 'row', backgroundColor: tokens.surface, borderWidth: 1,
        borderColor: tokens.border, borderRadius: 24, paddingVertical: 14,
      }}>
        {[
          { icon: 'storefront-outline' as const, text: `${REAL_SHOPS.length} ${t('shopsNearYou')}` },
          { icon: 'tag-outline' as const, text: t('bestPrices') },
          { icon: 'truck-delivery-outline' as const, text: t('doorDelivery') },
        ].map((chip, i) => (
          <AnimatedPressable key={chip.icon} accessibilityLabel={chip.text} scaleTo={0.94}
            style={{ flex: 1 }}
            onPress={() => {
              if (i === 0) router.push('/shops');
              else if (i === 1) { setBestFirst((v) => !v); showToast(t('bestPrices'), 'tag-outline'); }
              else showToast(t('driverBeforePay'), 'truck-delivery-outline');
            }}>
          <View style={{
            alignItems: 'center', gap: 7, paddingHorizontal: 8,
            borderLeftWidth: i === 0 ? 0 : 1, borderLeftColor: tokens.border,
          }}>
            <View style={{
              width: 40, height: 40, borderRadius: 14, backgroundColor: tokens.okBg,
              alignItems: 'center', justifyContent: 'center',
            }}>
              <Icon name={chip.icon} size={21} color={tokens.okInk} />
            </View>
            <AppText style={{ fontSize: 13, lineHeight: 18, fontWeight: '700', color: tokens.ink, textAlign: 'center' }}>{chip.text}</AppText>
          </View>
          </AnimatedPressable>
        ))}
      </View>
      <LocationBanner />
      <FadeInView index={1}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 4, paddingVertical: 2 }}>
          {CATEGORIES.map(([key, label], i) => (
            <CategoryTile key={key} label={t(label)} icon={CATEGORY_ICONS[key] ?? 'apps'}
              pastel={i} selected={cat === key} onPress={() => setCat(key)} />
          ))}
        </ScrollView>
      </FadeInView>

      <PromoCarousel
        index={2}
        slides={[
          { title: t('promoTitle'), subtitle: t('promoSub'), icon: 'shield-check-outline' },
          { title: t('promo2Title'), subtitle: t('promo2Sub'), icon: 'truck-check-outline' },
          { title: t('promo3Title'), subtitle: t('promo3Sub'), icon: 'tag-outline' },
        ]}
      />

      <SectionHeader title={cat === 'all' ? t('allProducts') : t('shopByCategory')} />
      {isLoading ? (
        <>
          <Notice tone="info" icon="cloud-outline">{t('serverWaking')}</Notice>
          <SkeletonProductGrid />
        </>
      ) : null}
      {isError ? <ErrorState message={t('networkError')} onRetry={() => { void refetch(); }} /> : null}
      {!isLoading && !isError && filtered.length === 0
        ? <EmptyState title={t('noShops')} kind="search" /> : null}
    </View>
  );

  const footer = (
    <View style={{ gap: 12, paddingTop: 14 }}>
      {loggedIn && orders.length ? (
        <Card index={3} onPress={() => router.push('/orders')} style={{ paddingVertical: 12 }}>
          <Row>
            <View style={{
              width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
              backgroundColor: tokens.pastels[1].bg,
            }}>
              <Icon name="repeat" size={24} color={tokens.pastels[1].ink} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Body bold>{t('reorder')}</Body>
              <Body muted>{orders[0]!.items.map((i) => i.productName).filter(Boolean).join(', ') || orders[0]!.shopName}</Body>
            </View>
            <Badge label={t(`state_${orders[0]!.state}` as TranslationKey)} tone="warn" />
            <Icon name="chevron-right" size={22} color={tokens.muted} />
          </Row>
        </Card>
      ) : null}

      <FadeInView index={4}>
        <SectionHeader title={t('nearbyShops')} actionLabel={t('viewAll')}
          onAction={() => router.push('/shops')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, paddingVertical: 4, paddingRight: 4 }}>
          {realShops.slice(0, 8).map((s, i) => (
            <ShopCard key={s.id} index={i} width={262} name={s.name}
              meta={`${s.village ? `${s.village} · ` : ''}${s.mandal} · ${distanceLabel(t, s)}`}
              pills={(
                <>
                        {s.phone ? <Badge label={t('callShop')} tone="neutral" icon="phone-outline" /> : null}
                </>
              )}
              onPress={() => router.push(`/shop/${s.id}`)} />
          ))}
        </ScrollView>
      </FadeInView>

    </View>
  );

  return (
    <Screen
      onRefresh={() => {
        setRefreshing(true);
        refetch().finally(() => setRefreshing(false));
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
      {header}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
        {filtered.map((p, index) => {
          const offer = bestOffer(p.id);
          const price = offer?.stock.pricePaise ?? null;
          const savings = price !== null && p.mrpPaise !== null && price < p.mrpPaise
            ? t('saveVsMrp', { amount: rupees(p.mrpPaise - price) }) : undefined;
          return (
            <View key={p.id} style={{ width: '50%', padding: 4 }}>
              <ProductCard
                index={index}
                name={lang === 'te' ? p.nameTe : p.name}
                brand={p.brand} grade={p.grade} weightKg={p.weightKg}
                category={p.category}
                seed={seedFor(p)}
                pastel={pastelFor(p.id)}
                priceLabel={price !== null ? `₹${rupees(price)}`
                  : p.mrpPaise !== null ? t('mrp', { price: rupees(p.mrpPaise) }) : t('priceAtShop')}
                {...(price !== null && p.mrpPaise !== null && price < p.mrpPaise
                  ? { mrpLabel: `₹${rupees(p.mrpPaise)}` } : {})}
                {...(savings ? { savingsLabel: savings } : {})}
                perLabel={price !== null ? `${t('perBag')} · ${t('bestPrice')}`
                  : p.weightKg > 0 ? t('weightKg', { kg: p.weightKg }) : t('perBag')}
                badge={p.availabilityOnly
                  ? <Badge label={t('availabilityShort')} tone="amber" icon="information-outline" />
                  : p.subsidised
                    ? <Badge label={t('pickupOnlyShort')} tone="neutral" icon="storefront-outline" />
                    : undefined}
                qty={cartQty(p.id)}
                addLabel={price === null ? t('viewShop') : t('add')}
                disabled={false}
                onAdd={() => (price === null || p.availabilityOnly
                  ? router.push(`/product/${p.id}`) : addProduct(p))}
                onQtyChange={(q) => setQty(p.id, q)}
                onPress={() => router.push(`/product/${p.id}`)}
              />
            </View>
          );
        })}
      </View>
      {footer}
    </Screen>
  );
}
