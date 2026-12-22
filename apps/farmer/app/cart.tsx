import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppText,
  Screen, AppHeader, Card, Title, Body, PrimaryButton, SecondaryButton,
  Stepper, EmptyState, Notice, Row, Caption, BottomActionBar, ProductArt, SavingsBadge, tokens,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, demoProducts, rupees, useCatalogue } from '@rythulink/api';
import {
  useFarmer, cartLineDisplayName, cartLineMaxQty, cartTotalPaise,
  cartLineWeightKg, knownCartWeightKg, type CartLine,
} from '../src/store';
import { pastelFor, seedFor } from '../src/visuals';
import { unitLabelKeys } from '../src/unitLabel';

export default function Cart() {
  const { t, lang } = useT();
  const router = useRouter();
  const catalogue = useCatalogue((s) => s.products);
  const { cart, cartShopId, cartShopName, setQty, restoreCartLine } = useFarmer();
  // Last line removed via the stepper, kept so one accidental − tap at qty 1
  // is reversible (#347) instead of silently losing the item (and the shop).
  const [removed, setRemoved] = useState<
    { shopId: string; shopName: string; line: CartLine; index: number } | null>(null);
  const changeQty = (line: CartLine, index: number, qty: number) => {
    if (qty <= 0 && cartShopId) {
      setRemoved({ shopId: cartShopId, shopName: cartShopName, line, index });
    }
    setQty(line.productId, qty);
  };
  return (
    <Screen bottom={cart.length
      ? (
        <BottomActionBar totalLabel={t('itemTotal')} totalValue={`₹${rupees(cartTotalPaise(cart))}`}
          actionLabel={t('continue')} icon="arrow-right" onAction={() => router.push('/checkout')} />
      )
      : <PrimaryButton label={t('home')} icon="home-outline" onPress={() => router.replace('/home')} />}>
      <AppHeader eyebrow={cartShopName ? t('cartFrom', { shop: cartShopName }) : undefined}
        title={t('cart')} subtitle={t('oneShopOnly')} />
      {removed ? (
        <Card>
          <Body>{t('removedFromCart', { name: cartLineDisplayName(removed.line, lang, catalogue?.find((p) => p.id === removed.line.productId)?.nameTe) })}</Body>
          <SecondaryButton label={t('undo')} icon="undo-variant"
            onPress={() => {
              restoreCartLine(removed.shopId, removed.shopName, removed.line, removed.index);
              setRemoved(null);
            }} />
        </Card>
      ) : null}
      {cart.length === 0 ? (
        <EmptyState title={t('cartEmpty')} hint={t('cartEmptyHint')} kind="basket"
          actionLabel={t('allProducts')} actionIcon="apps"
          onAction={() => router.push('/products')} />
      ) : (
        <>
          {cart.map((l, i) => {
            // Live catalogue first (#325): demo ids never match live lines,
            // so a demo-only lookup hid Telugu names, artwork and MRP savings.
            const product = catalogue?.find((p) => p.id === l.productId)
              ?? (DEMO_MODE ? demoProducts.find((p) => p.id === l.productId) : undefined);
            const pastel = tokens.pastels[pastelFor(l.productId)]!;
            return (
              <Card key={l.productId} index={i + 1}>
                <Row>
                  <View style={{
                    width: 62, height: 62, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: pastel.bg,
                  }}>
                    <ProductArt category={product?.category ?? 'fertiliser'} seed={product ? seedFor(product) : 0} size={56} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Title>{cartLineDisplayName(l, lang, product?.nameTe)}</Title>
                    <Caption>₹{rupees(l.pricePaise)} {t(unitLabelKeys(product?.unit).per)}{cartLineWeightKg(l) !== null
                      ? ` · ${t('weightKg', { kg: cartLineWeightKg(l)! })}` : ''}</Caption>
                  </View>
                  <Title>₹{rupees(l.pricePaise * l.qty)}</Title>
                </Row>
                {product && product.mrpPaise !== null && l.pricePaise < product.mrpPaise ? (
                  <SavingsBadge label={t('saveVsMrp', { amount: rupees((product.mrpPaise - l.pricePaise) * l.qty) })} />
                ) : null}
                {l.subsidised ? <Notice icon="storefront-outline">{t('subsidisedPickupOnly')}</Notice> : null}
                <Row>
                  <Body muted>{t('quantity')}</Body>
                  <Stepper compact value={l.qty} onChange={(q) => changeQty(l, i, q)} min={0} max={cartLineMaxQty(l)} />
                </Row>
                {l.stockQty !== undefined && l.qty >= cartLineMaxQty(l) && cartLineMaxQty(l) < 50 ? (
                  <Caption>{t('lowStock', { count: cartLineMaxQty(l) })}</Caption>
                ) : null}
              </Card>
            );
          })}
          <Card index={cart.length + 1}>
            <Row>
              <View style={{ flex: 1 }}><Title>{t('itemTotal')}</Title></View>
              <Title>₹{rupees(cartTotalPaise(cart))}</Title>
            </Row>
            <Body muted>{knownCartWeightKg(cart) !== null
              ? `${t('totalWeight')}: ${t('weightKg', { kg: knownCartWeightKg(cart)! })} · `
              : ''}{t('reservedNote')}</Body>
          </Card>
          <SecondaryButton label={t('addMore')} icon="plus-circle-outline" onPress={() => router.push('/home')} />
        </>
      )}
    </Screen>
  );
}
