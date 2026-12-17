import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Screen, AppHeader, Card, Body, Caption, Row, Icon, Badge, SearchBar, tokens,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useSession } from '@rythulink/api';
import { nearbyRealShops, distanceLabel, locationLabel } from '../src/location';

export default function Shops() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [query, setQuery] = useState('');
  const shops = useMemo(() => nearbyRealShops(session).filter((s) =>
    `${s.name} ${s.village} ${s.mandal}`.toLowerCase().includes(query.toLowerCase())),
  [session, query]);

  return (
    <Screen>
      <AppHeader eyebrow={`${t('deliveringTo')} · ${locationLabel(t, session)}`}
        title={t('allShops')}
        subtitle={t('shopsCount', { count: shops.length })} />
      <SearchBar label={t('searchShopList')} value={query} onChangeText={setQuery}
        placeholder={t('searchShopList')} />
      {shops.slice(0, 60).map((s) => (
        <Card key={s.id} onPress={() => router.push(`/shop/${s.id}`)}>
          <Row>
            <View style={{
              width: 48, height: 48, borderRadius: 16, alignItems: 'center',
              justifyContent: 'center', backgroundColor: tokens.okBg,
            }}>
              <Icon name="storefront-outline" size={25} color={tokens.okInk} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Body bold>{s.name}</Body>
              <Caption>{s.village ? `${s.village} · ` : ''}{s.mandal} · {distanceLabel(t, s)}</Caption>
            </View>
            <Badge label={distanceLabel(t, s)} tone="ok" icon="map-marker-outline" />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
