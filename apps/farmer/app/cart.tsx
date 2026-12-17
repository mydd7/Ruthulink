import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppText,
  Screen, AppHeader, Card, Title, Body, PrimaryButton, SecondaryButton,
  Stepper, EmptyState, Notice, Row, Caption, BottomActionBar, ProductArt, SavingsBadge, tokens,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { demoProducts, rupees } from '@rythulink/api';
import { useFarmer, cartTotalPaise, cartWeightKg } from '../src/store';
import { pastelFor, seedFor } from '../src/visuals';

export default function Cart() {
  const { t, lang } = useT();
  const router = useRouter();
  const { cart, cartShopName, setQty } = useFarmer();
  return (
    <Screen bottom={cart.length
      ? (
        <BottomActionBar totalLabel={t('itemTotal')} totalValue={`₹${rupees(cartTotalPaise(cart))}`}
          actionLabel={t('continue')} icon="arrow-right" onAction={() => router.push('/checkout')} />
      )
      : <PrimaryButton label={t('home')} icon="home-outline" onPress={() => router.replace('/home')} />}>
      <AppHeader eyebrow={cartShopName ? t('cartFrom', { shop: cartShopName }) : undefined}
        title={t('cart')} subtitle={t('oneShopOnly')} />
      {cart.length === 0 ? (
        <>
          <EmptyState title={t('cartEmpty')} hint={t('cartEmptyHint')} kind="basket" />
          <SecondaryButton label={t('allProducts')} icon="apps" onPress={() => router.push('/home')} />
        </>
      ) : (
        <>
          {cart.map((l, i) => {
            const product = demoProducts.find((p) => p.id === l.productId);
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
                    <Title>{lang === 'te' && product ? product.nameTe : l.productName}</Title>
                    <Caption>₹{rupees(l.pricePaise)} {t('perBag')} · {t('weightKg', { kg: l.qty * l.weightKg })}</Caption>
                  </View>
                  <Title>₹{rupees(l.pricePaise * l.qty)}</Title>
                </Row>
                {product && product.mrpPaise !== null && l.pricePaise < product.mrpPaise ? (
                  <SavingsBadge label={t('saveVsMrp', { amount: rupees((product.mrpPaise - l.pricePaise) * l.qty) })} />
                ) : null}
                {l.subsidised ? <Notice icon="storefront-outline">{t('subsidisedPickupOnly')}</Notice> : null}
                <Row>
                  <Body muted>{t('quantity')}</Body>
                  <Stepper compact value={l.qty} onChange={(q) => setQty(l.productId, q)} min={0} max={50} />
                </Row>
              </Card>
            );
          })}
          <Card index={cart.length + 1}>
            <Row>
              <View style={{ flex: 1 }}><Title>{t('itemTotal')}</Title></View>
              <Title>₹{rupees(cartTotalPaise(cart))}</Title>
            </Row>
            <Body muted>{t('totalWeight')}: {t('weightKg', { kg: cartWeightKg(cart) })} · {t('reservedNote')}</Body>
          </Card>
          <SecondaryButton label={t('addMore')} icon="plus-circle-outline" onPress={() => router.push('/home')} />
        </>
      )}
    </Screen>
  );
}
