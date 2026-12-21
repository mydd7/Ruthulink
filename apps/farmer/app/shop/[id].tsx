import React from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Screen, AppHeader, Card, Title, Body, SectionHeader, Badge, PrimaryButton,
  Row, Caption, Icon, PriceTag, ProductArt, SavingsBadge, StockBar, tokens,
  useTheme, FadeInView, EmptyState, ErrorState, SecondaryButton,
} from '@rythulink/ui';
import { useT, localiseTime } from '@rythulink/i18n';
import {
  DEMO_MODE, demoProducts, demoShops, demoStock, rupees, useSession,
} from '@rythulink/api';
import { nearbyRealShops, distanceLabel, farmerPointIsApproximate } from '../../src/location';
import { pastelFor, seedFor } from '../../src/visuals';

export default function ShopPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useT();
  const theme = useTheme();
  const router = useRouter();
  const session = useSession();
  const real = nearbyRealShops(session).find((s) => s.id === id);
  const demoShop = DEMO_MODE ? demoShops.find((s) => s.id === id) : undefined;
  const shop = demoShop ?? demoShops[0]!;
  // Live directory shops have no stock feed until they claim + join; showing
  // another shop's demo stock/prices under a real shop's name is misleading.
  const stock = DEMO_MODE && demoShop
    ? demoStock.filter((st) => st.shopId === demoShop.id) : [];
  const infoRow = (icon: 'shield-check-outline' | 'clock-outline' | 'cellphone-check', text: string) => (
    <Row>
      <View style={{
        width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
        backgroundColor: theme.tint,
      }}>
        <Icon name={icon} size={21} color={theme.tintInk} />
      </View>
      <Body>{text}</Body>
    </Row>
  );
  const phone = real ? real.phone : shop.phone;
  if (!real && !demoShop) {
    return (
      <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={() => router.replace('/shops')} />}>
        <AppHeader title={t('allShops')} />
        <ErrorState message={t('shopNotFound')} />
      </Screen>
    );
  }
  return (
    <Screen bottom={phone ? <PrimaryButton label={t('callShop')} icon="phone-outline"
      onPress={() => { Linking.openURL(`tel:${phone}`).catch(() => undefined); }} /> : undefined}>
      <AppHeader
        eyebrow={real
          ? `${real.village ? `${real.village} · ` : ''}${real.mandal} · ${distanceLabel(t, real, farmerPointIsApproximate(session))}`
          : `${shop.villageName} · ${t('kmAway', { km: shop.distanceKm ?? '' })}`}
        title={real ? real.name : shop.name} subtitle={t('promoSub')}>
        <Row>
          {real
            ? <Badge label={distanceLabel(t, real, farmerPointIsApproximate(session))} tone="ok" icon="map-marker-outline" />
            : <Badge label={shop.isOpen ? t('openNow') : t('closedNow')}
                tone={shop.isOpen ? 'ok' : 'danger'} icon="clock-outline" />}
          {!real && shop.rating ? <Badge label={`★ ${shop.rating}`} tone="amber" icon="star" /> : null}
        </Row>
      </AppHeader>
      <Card index={1}>
        {real ? (
          <>
            {infoRow('shield-check-outline', t('licencePending'))}
            {real.hours ? infoRow('clock-outline', t('hours', { hours: real.hours })) : null}
            {infoRow('cellphone-check', real.phone || t('phoneNotListed'))}
          </>
        ) : (
          <>
            {infoRow('shield-check-outline', t('licenceNo', { no: shop.authorisationNo }))}
            {infoRow('clock-outline', t('hours', { hours: localiseTime(lang, shop.openingHours) }))}
            {infoRow('cellphone-check', t('shopUpiId', { upi: shop.upiId }))}
          </>
        )}
      </Card>
      <SectionHeader title={t('stock')} />
      {stock.length === 0 ? (
        <>
          <EmptyState title={t('noStockYet')} kind="search" />
          {phone ? (
            <SecondaryButton label={t('callShop')} icon="phone-outline"
              onPress={() => { Linking.openURL(`tel:${phone}`).catch(() => undefined); }} />
          ) : null}
          <SecondaryButton label={t('allProducts')} icon="apps"
            onPress={() => router.push('/home')} />
        </>
      ) : null}
      {stock.map((st, i) => {
        const p = demoProducts.find((x) => x.id === st.productId);
        if (!p) return null;
        const out = st.outOfStock || st.qty === 0;
        const pastel = tokens.pastels[pastelFor(p.id)]!;
        return (
          <Card key={st.productId} index={i + 2} onPress={() => router.push(`/product/${p.id}`)}>
            <Row>
              <View style={{
                width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
                backgroundColor: pastel.bg,
              }}>
                <ProductArt category={p.category} seed={seedFor(p)} size={54} />
              </View>
              <View style={{ flex: 1 }}>
                <Title>{lang === 'te' ? p.nameTe : p.name}</Title>
                <Caption>{t('updatedAt', { time: localiseTime(lang, st.updatedAt) })}</Caption>
              </View>
              <Badge label={out ? t('outOfStock') : t('inStock', { count: st.qty })}
                tone={out ? 'danger' : 'ok'} icon="package-variant-closed" />
            </Row>
            <StockBar qty={out ? 0 : st.qty} label={t('stockLevel')} />
            {p.mrpPaise !== null && st.pricePaise < p.mrpPaise ? (
              <SavingsBadge label={t('saveVsMrp', { amount: rupees(p.mrpPaise - st.pricePaise) })} />
            ) : null}
            <PriceTag price={`₹${rupees(st.pricePaise)}`}
              {...(p.mrpPaise !== null && st.pricePaise < p.mrpPaise ? { mrp: `₹${rupees(p.mrpPaise)}` } : {})}
              perLabel={t('perBag')} />
          </Card>
        );
      })}
      <FadeInView index={3}><Body muted>{t('payShopDirect')}</Body></FadeInView>
    </Screen>
  );
}
