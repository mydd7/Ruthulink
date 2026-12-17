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
  PromoCarousel, BottomActionBar, FadeInView, Icon, SkeletonProductGrid,
  showToast, tokens, AppText, AnimatedPressable,
} from '@rythulink/ui';
import { useT, type TranslationKey } from '@rythulink/i18n';
import {
  demoProducts, demoShops, demoStock, demoVillages, rupees, shopVisible,
  useSession, type Product,
} from '@rythulink/api';
import { useFarmer, cartTotalPaise } from '../src/store';
import { CATEGORY_ICONS, pastelFor, seedFor } from '../src/visuals';

const CATEGORIES = [
  ['all', 'allProducts'], ['fertiliser', 'catFertiliser'], ['organic', 'catOrganic'],
  ['seed', 'catSeed'], ['pesticide', 'catPesticide'], ['tools', 'catTools'],
] as const;

export default function Home() {
  const { t, lang } = useT();
  const router = useRouter();
  const session = useSession();
  const cart = useFarmer((s) => s.cart);
  const orders = useFarmer((s) => s.orders);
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

  const { data: products, isLoading, refetch } = useQuery({
    queryKey: ['products'],
    queryFn: async () => demoProducts, // demo/offline seed; API replaces when configured
  });
  const visibleShops = demoShops.filter((s) => shopVisible(s.authorisationExpiry, s.approved));
  const village = demoVillages.find((v) => v.id === session.villageId) ?? demoVillages[0]!;
  const filtered = useMemo(() => {
    const list = (products ?? []).filter((p) =>
      (cat === 'all' || p.category === cat) &&
      (p.name.toLowerCase().includes(query.toLowerCase()) || p.nameTe.includes(query)));
    return bestFirst ? [...list].sort((a, b) => (b.mrpPaise) - (a.mrpPaise)) : list;
  }, [products, cat, query, bestFirst]);

  const bestOffer = (productId: string) => {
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
          eyebrow={`${t('deliveringTo')} · ${lang === 'te' ? village.nameTe : village.name}`}
          title={t('greeting')}
          subtitle={t('farmerHomeSub')}
        />
        <View style={{ marginTop: -30, marginHorizontal: 12 }}>
          <SearchBar label={t('searchProducts')} value={query} onChangeText={setQuery}
            placeholder={t('searchPlaceholder')} />
        </View>
      </Animated.View>
      <View style={{
        flexDirection: 'row', backgroundColor: tokens.surface, borderWidth: 1,
        borderColor: tokens.border, borderRadius: 24, paddingVertical: 14,
      }}>
        {[
          { icon: 'storefront-outline' as const, text: `${visibleShops.filter((x) => x.isOpen).length} ${t('shopsOpenNow')}` },
          { icon: 'tag-outline' as const, text: t('bestPrices') },
          { icon: 'truck-delivery-outline' as const, text: t('doorDelivery') },
        ].map((chip, i) => (
          <AnimatedPressable key={chip.text} accessibilityLabel={chip.text} scaleTo={0.94}
            style={{ flex: 1 }}
            onPress={() => {
              if (i === 0) router.push(`/shop/${visibleShops[0]!.id}`);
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
      {isLoading ? <SkeletonProductGrid /> : null}
      {!isLoading && filtered.length === 0 ? <EmptyState title={t('noShops')} kind="search" /> : null}
    </View>
  );

  const footer = (
    <View style={{ gap: 12, paddingTop: 14 }}>
      {orders.length ? (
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
              <Body muted>{orders[0]!.items.map((i) => i.productName).join(', ')}</Body>
            </View>
            <Badge label={t(`state_${orders[0]!.state}` as TranslationKey)} tone="warn" />
            <Icon name="chevron-right" size={22} color={tokens.muted} />
          </Row>
        </Card>
      ) : null}

      <FadeInView index={4}>
        <SectionHeader title={t('nearbyShops')} actionLabel={t('viewAll')}
          onAction={() => router.push(`/shop/${visibleShops[0]!.id}`)} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, paddingVertical: 4, paddingRight: 4 }}>
          {visibleShops.slice(0, 4).map((s, i) => (
            <ShopCard key={s.id} index={i} width={262} name={s.name}
              meta={`${s.villageName} · ${t('kmAway', { km: s.distanceKm ?? '' })}`}
              pills={(
                <>
                  {s.rating ? <Badge label={String(s.rating)} tone="amber" icon="star" /> : null}
                  <Badge label={s.isOpen ? t('openNow') : t('closedNow')}
                    tone={s.isOpen ? 'ok' : 'danger'} icon="clock-outline" />
                  <Badge label={t('licenceNo', { no: s.authorisationNo })} tone="neutral" icon="shield-check-outline" />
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
        refetch().finally(() => setTimeout(() => setRefreshing(false), 500));
      }}
      refreshing={refreshing}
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
          const savings = price !== null && price < p.mrpPaise
            ? t('saveVsMrp', { amount: rupees(p.mrpPaise - price) }) : undefined;
          return (
            <View key={p.id} style={{ width: '50%', padding: 4 }}>
              <ProductCard
                index={index}
                name={lang === 'te' ? p.nameTe : p.name}
                category={p.category}
                seed={seedFor(p)}
                pastel={pastelFor(p.id)}
                priceLabel={price !== null ? `₹${rupees(price)}` : t('outOfStock')}
                {...(price !== null && price < p.mrpPaise ? { mrpLabel: `₹${rupees(p.mrpPaise)}` } : {})}
                {...(savings ? { savingsLabel: savings } : {})}
                perLabel={price !== null ? `${t('perBag')} · ${t('bestPrice')}` : t('mrp', { price: rupees(p.mrpPaise) })}
                badge={p.availabilityOnly
                  ? <Badge label={t('availabilityShort')} tone="amber" icon="information-outline" />
                  : p.subsidised
                    ? <Badge label={t('pickupOnlyShort')} tone="neutral" icon="storefront-outline" />
                    : undefined}
                qty={cartQty(p.id)}
                addLabel={t('add')}
                disabled={price === null || p.availabilityOnly}
                onAdd={() => (p.availabilityOnly ? router.push(`/product/${p.id}`) : addProduct(p))}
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
