import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Screen, AppHeader, Card, Title, Body, Badge, PrimaryButton, EmptyState,
  Row, Caption, Icon, useTheme,
} from '@rythulink/ui';
import { useT, localiseTime, type TranslationKey } from '@rythulink/i18n';
import { rupees, useSession } from '@rythulink/api';
import { useFarmer } from '../src/store';

export default function Orders() {
  const { t, lang } = useT();
  const theme = useTheme();
  const router = useRouter();
  const orders = useFarmer((s) => s.orders);
  const loggedIn = useSession((s) => s.loggedIn);
  return (
    <Screen>
      <AppHeader title={t('orderHistory')} subtitle={t('farmerHomeSub')} />
      {!loggedIn ? (
        <>
          <EmptyState title={t('loginToSeeOrders')} hint={t('ordersGuestHint')} kind="basket" />
          <PrimaryButton label={t('login')} icon="login"
            onPress={() => router.push('/login?next=/orders' as never)} />
        </>
      ) : orders.length === 0 ? <EmptyState title={t('noOrders')} kind="basket" /> : orders.map((o, i) => (
        <Card key={o.id} index={i + 1} onPress={() => router.push(`/order/${o.id}`)}>
          <Row>
            <View style={{
              width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
              backgroundColor: theme.tint,
            }}>
              <Icon name={o.fulfilment === 'delivery' ? 'truck-delivery-outline' : 'storefront-outline'}
                size={26} color={theme.tintInk} />
            </View>
            <View style={{ flex: 1 }}>
              <Title>{o.shopName}</Title>
              <Caption>{localiseTime(lang, o.createdAt)} · {o.items.map((it) => `${it.productName} × ${it.qty}`).join(', ')}</Caption>
            </View>
            <Icon name="chevron-right" size={24} color={theme.accent} />
          </Row>
          <Row>
            <Badge label={t(`state_${o.state}` as TranslationKey)} tone="warn" icon="clock-outline" />
            <View style={{ flex: 1 }} />
            <Body bold>₹{rupees(o.itemTotalPaise)}</Body>
          </Row>
          <Body>{t('trackOrder')} →</Body>
        </Card>
      ))}
    </Screen>
  );
}
