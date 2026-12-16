import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText,
  Screen, Card, Title, Body, SectionHeader, Badge, Notice, Caption,
  SecondaryButton, Stepper, Row, EmptyState, FadeInView, Icon,
  BottomActionBar, PriceTag, ProductArt, SavingsBadge, StockBar, showToast, tokens, useTheme,
} from '@rythulink/ui';
import { useT, localiseTime } from '@rythulink/i18n';
import { demoProducts, demoShops, demoStock, rupees, shopVisible } from '@rythulink/api';
import { useFarmer } from '../../src/store';
import { pastelFor, seedFor } from '../../src/visuals';

export default function ProductPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useT();
  const theme = useTheme();
  const router = useRouter();
  const addToCart = useFarmer((s) => s.addToCart);
  const [qty, setQty] = useState(1);
  const [selectedShop, setSelectedShop] = useState<string | null>(null);
  const product = demoProducts.find((p) => p.id === id) ?? demoProducts[1]!;
  const offers = demoStock
    .filter((st) => st.productId === product.id)
    .map((st) => ({ stock: st, shop: demoShops.find((s) => s.id === st.shopId)! }))
    .filter((o) => o.shop && shopVisible(o.shop.authorisationExpiry, o.shop.approved))
    .sort((a, b) => a.stock.pricePaise - b.stock.pricePaise);
  const chosen = offers.find((o) => o.shop.id === selectedShop) ?? offers.find((o) => !o.stock.outOfStock && o.stock.qty > 0);
  const pastel = tokens.pastels[pastelFor(product.id)]!;

  return (
    <Screen bottom={product.availabilityOnly ? undefined : (
      <BottomActionBar
        totalLabel={chosen ? chosen.shop.name.replace('Demo ', '') : t('chooseShop')}
        totalValue={chosen ? `₹${rupees(chosen.stock.pricePaise * qty)}` : '—'}
        actionLabel={t('addToCart')} icon="cart-plus" disabled={!chosen}
        onAction={() => {
          if (!chosen) return;
          addToCart(chosen.shop.id, chosen.shop.name, {
            productId: product.id, productName: product.name, qty,
            pricePaise: chosen.stock.pricePaise, weightKg: product.weightKg, subsidised: product.subsidised,
          });
          showToast(t('addedToCart', { name: lang === 'te' ? product.nameTe : product.name }), 'cart-check');
          router.push('/cart');
        }}
      />
    )}>
      <FadeInView index={0}>
        <View style={{
          backgroundColor: pastel.bg, borderRadius: 28, padding: 22, alignItems: 'center', gap: 8,
          ...tokens.shadowSm,
        }}>
          <ProductArt category={product.category} seed={seedFor(product)} size={168} />
          <Title>{lang === 'te' ? product.nameTe : product.name}</Title>
          <Row>
            <Badge label={t('mrp', { price: rupees(product.mrpPaise) })} tone="neutral" icon="tag-outline" />
            <Badge label={t('weightKg', { kg: product.weightKg })} tone="neutral" icon="weight-kilogram" />
            {product.availabilityOnly
              ? <Badge label={t('availabilityShort')} tone="amber" icon="information-outline" />
              : product.subsidised
                ? <Badge label={t('pickupOnlyShort')} tone="neutral" icon="storefront-outline" />
                : null}
          </Row>
          <Body muted>{lang === 'te' ? (product.descriptionTe ?? product.description) : product.description}</Body>
        </View>
      </FadeInView>

      {product.availabilityOnly ? <Notice icon="information-outline">{t('ureaAvailabilityOnly')}</Notice> : null}
      {product.subsidised && !product.availabilityOnly ? <Notice icon="storefront-outline">{t('subsidisedPickupOnly')}</Notice> : null}

      {!product.availabilityOnly ? (
        <Card index={1}>
          <Row>
            <View style={{ flex: 1 }}>
              <Title>{t('quantity')}</Title>
              <Caption>{t('weightKg', { kg: qty * product.weightKg })}</Caption>
            </View>
            <Stepper value={qty} onChange={setQty} min={1} max={50} />
          </Row>
        </Card>
      ) : null}

      <SectionHeader title={t('comparePrices')} />
      {offers.length === 0 ? <EmptyState title={t('noShops')} kind="search" /> : offers.map(({ shop, stock }, i) => {
        const selected = chosen?.shop.id === shop.id;
        const out = stock.outOfStock || stock.qty === 0;
        return (
          <Card key={shop.id} index={i + 2} onPress={() => setSelectedShop(shop.id)}
            style={selected ? { borderColor: theme.accent, borderWidth: 2.5, backgroundColor: theme.tint } : undefined}>
            <Row>
              <View style={{
                width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
                backgroundColor: selected ? '#fff' : theme.tint,
              }}>
                <Icon name="storefront-outline" size={25} color={theme.tintInk} />
              </View>
              <View style={{ flex: 1 }}>
                <Title>{shop.name}</Title>
                <Caption>{shop.villageName} · {t('kmAway', { km: shop.distanceKm ?? '' })}</Caption>
              </View>
            </Row>
            <Row>
              {selected ? <Badge label={t('selected')} tone="ok" icon="check" /> : null}
              {shop.rating ? <Badge label={String(shop.rating)} tone="amber" icon="star" /> : null}
              <Badge label={shop.isOpen ? t('openNow') : t('closedNow')}
                tone={shop.isOpen ? 'ok' : 'danger'} icon="clock-outline" />
              <Badge
                label={out ? t('outOfStock') : stock.qty <= 5 ? t('lowStock', { count: stock.qty }) : t('inStock', { count: stock.qty })}
                tone={out ? 'danger' : stock.qty <= 5 ? 'warn' : 'ok'} icon="package-variant-closed" />
            </Row>
            <StockBar qty={out ? 0 : stock.qty} label={t('stockLevel')} />
            {stock.pricePaise < product.mrpPaise ? (
              <SavingsBadge label={t('saveVsMrp', { amount: rupees(product.mrpPaise - stock.pricePaise) })} />
            ) : null}
            <PriceTag large price={`₹${rupees(stock.pricePaise)}`}
              {...(stock.pricePaise < product.mrpPaise ? { mrp: `₹${rupees(product.mrpPaise)}` } : {})}
              perLabel={t('perBag')} />
            <Caption>{t('updatedAt', { time: localiseTime(lang, stock.updatedAt) })} · {t('licenceNo', { no: shop.authorisationNo })}</Caption>
            <SecondaryButton label={t('viewShop')} icon="storefront-outline"
              onPress={() => router.push(`/shop/${shop.id}`)} />
          </Card>
        );
      })}
    </Screen>
  );
}
