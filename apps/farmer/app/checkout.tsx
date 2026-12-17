import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Screen, AppHeader, Card, Title, Body, SectionTitle, TextField, Notice, Icon,
  Row, Caption, SegmentedControl, BottomActionBar, Banner, SuccessOverlay, tokens,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  apiOrQueue, deliveryFeePaise, demoProducts, demoShops, rupees,
  useSession, DEMO_MODE, type Order,
} from '@rythulink/api';
import { nearbyRealShops, locationLabel } from '../src/location';
import { useFarmer, cartTotalPaise } from '../src/store';

const Dashed = () => (
  <View style={{ borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: tokens.borderStrong, marginVertical: 4 }} />
);

export default function Checkout() {
  const { t, lang } = useT();
  const router = useRouter();
  const session = useSession();
  const { cart, cartShopId, cartShopName, fulfilment, setFulfilment, address, setAddress, addOrder, clearCart } = useFarmer();
  const realShop = nearbyRealShops(session).find((s) => s.id === cartShopId);
  const shop = demoShops.find((s) => s.id === cartShopId) ?? demoShops[0]!;
  const shopId = realShop ? realShop.id : shop.id;
  const shopName = cartShopName || (realShop ? realShop.name : shop.name);
  const hasSubsidised = cart.some((l) => l.subsidised);
  const fee = fulfilment === 'delivery'
    ? deliveryFeePaise(realShop ? realShop.distanceKm : shop.distanceKm ?? 3) : 0;
  const villageName = session.villageName || session.mandal || 'Suryapet';
  const itemTotal = cartTotalPaise(cart);
  const [placedId, setPlacedId] = useState<string | null>(null);

  const send = async () => {
    if (!session.loggedIn) { router.push('/login?next=/checkout' as never); return; }
    const order: Order = {
      id: `o-${Date.now()}`, farmerName: session.name || 'Demo Farmer 1',
      farmerPhone: session.phone || '9000000020', shopId, shopName,
      villageId: session.villageId, villageName, fulfilment, state: 'requested',
      items: cart.map((l) => ({ productId: l.productId, productName: l.productName, qty: l.qty, pricePaise: l.pricePaise, weightKg: l.weightKg })),
      itemTotalPaise: itemTotal, deliveryFeePaise: fee,
      pickupCode: String(1000 + Math.floor(Math.random() * 9000)),
      deliveryOtp: String(1000 + Math.floor(Math.random() * 9000)),
      address: address || undefined, createdAt: 'just now',
    };
    if (!DEMO_MODE) {
      await apiOrQueue('/orders', { shop_id: shopId, fulfilment, village_id: session.villageId, address, items: order.items }).catch(() => undefined);
    }
    addOrder(order); clearCart();
    setPlacedId(order.id);
  };

  return (
    <Screen bottom={(
      <BottomActionBar totalLabel={t('totalToShop')} totalValue={`₹${rupees(itemTotal)}`}
        actionLabel={session.loggedIn ? t('sendOrder') : t('loginToOrder')} icon="send-outline" disabled={!cart.length || (fulfilment === 'delivery' && !hasSubsidised && !address.trim())} onAction={send} />
    )}>
      <AppHeader eyebrow={cartShopName ? t('cartFrom', { shop: cartShopName }) : undefined}
        title={t('summary')} subtitle={t('payShopDirect')} />
      <SectionTitle>{t('fulfilmentTitle')}</SectionTitle>
      <SegmentedControl
        value={hasSubsidised ? 'pickup' : fulfilment}
        onChange={(key) => { if (key === 'pickup' || !hasSubsidised) setFulfilment(key as 'pickup' | 'delivery'); }}
        options={[
          { key: 'pickup', label: t('pickup'), icon: 'storefront-outline' },
          { key: 'delivery', label: t('delivery'), icon: 'truck-delivery-outline' },
        ]}
      />
      {hasSubsidised ? <Notice icon="storefront-outline">{t('subsidisedPickupOnly')}</Notice> : null}
      {fulfilment === 'delivery' && !hasSubsidised ? (
        <>
          <Banner index={1} icon="truck-check-outline" title={t('driverBeforePay')} />
          <Card index={1}>
            <Row>
              <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: tokens.okBg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="map-marker" size={26} color={tokens.okInk} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Caption>{t('deliverTo')}</Caption>
                <Title>{locationLabel(t, session)}</Title>
                <Caption>{session.phone ? `${t('driverWillCall')}: ${session.phone}` : t('loginReasonCheckout')}</Caption>
              </View>
            </Row>
            <TextField label={t('address')} icon="home-map-marker" value={address}
              onChangeText={setAddress} placeholder={t('addressPlaceholder')} />
            {!address.trim() ? <Notice tone="warn" icon="alert-circle-outline">{t('addressRequired')}</Notice> : null}
          </Card>
        </>
      ) : null}
      <Card index={2}>
        <Title>{t('billDetails')}</Title>
        {cart.map((l) => {
          const product = demoProducts.find((p) => p.id === l.productId);
          return (
            <Row key={l.productId}>
              <View style={{ flex: 1 }}>
                <Body>{lang === 'te' && product ? product.nameTe : l.productName} × {l.qty}</Body>
                <Caption>₹{rupees(l.pricePaise)} {t('perBag')}</Caption>
              </View>
              <Body bold>₹{rupees(l.pricePaise * l.qty)}</Body>
            </Row>
          );
        })}
        <Dashed />
        <Row>
          <View style={{ flex: 1 }}><Body>{t('itemTotal')}</Body></View>
          <Body bold>₹{rupees(itemTotal)}</Body>
        </Row>
        {fulfilment === 'delivery' && !hasSubsidised ? (
          <>
            <Row>
              <View style={{ flex: 1 }}>
                <Body>{t('deliveryFeeDriver')}</Body>
                <Caption>{t('deliveryFeeNote')}</Caption>
              </View>
              <Body bold>₹{rupees(fee)}</Body>
            </Row>
            <Dashed />
          </>
        ) : null}
        <Row>
          <View style={{ flex: 1 }}>
            <Title>{t('totalToShop')}</Title>
            <Caption>{shopName}</Caption>
          </View>
          <Title>₹{rupees(itemTotal)}</Title>
        </Row>
      </Card>
      <Notice tone="info" icon="shield-check-outline">{t('reservedNote')}</Notice>
      <SuccessOverlay
        visible={placedId !== null}
        title={t('orderPlacedTitle')}
        subtitle={t('orderPlacedSub')}
        actionLabel={t('trackMyOrder')}
        onAction={() => { if (placedId) router.replace(`/order/${placedId}`); }}
      />
    </Screen>
  );
}
