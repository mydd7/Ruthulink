import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Screen, AppHeader, Card, Body, Caption, Row, Icon, SearchBar, tokens,
  EmptyState, SecondaryButton, SegmentedControl, Badge, Notice,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useQuery } from '@tanstack/react-query';
import { useDirectory, useSession, refreshDirectory, DEMO_MODE } from '@rythulink/api';
import { shopStatusBadge, shopStatusMap, showDirectoryStaleNotice } from '../src/shopStatus';
import { shopCardA11yLabel } from '../src/shopCardLabel';
import {
  nearbyRealShops, locationLabel, farmerPoint, hasLocation,
  farmerPointIsApproximate, shopMetaLabel,
} from '../src/location';
import { LocationBanner } from '../src/LocationBanner';
import { shopMatchesQuery } from '../src/shopSearch';
import { ShopsMap } from '../src/ShopsMap';

export default function Shops() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(60);
  const [view, setView] = useState<'list' | 'map'>('list');
  // Live claimed/approved status, same as home (#341): an unclaimed
  // directory shop must not look orderable in the full list either.
  // Failure means no status badge (never fake status) plus a warning
  // notice with retry (#526), so the stale list does not look current.
  const directoryQuery = useQuery({
    queryKey: ['directory-shops'],
    enabled: !DEMO_MODE,
    queryFn: refreshDirectory,
    staleTime: 5 * 60 * 1000,
  });
  const shopStatus = useMemo(
    () => shopStatusMap(directoryQuery.data), [directoryQuery.data]);
  const directoryShops = useDirectory((st) => st.shops); // re-sort after a live refresh (#16)
  const shops = useMemo(() => nearbyRealShops(session).filter((s) =>
    shopMatchesQuery(s, query)),
  [session, query, directoryShops]);

  return (
    <Screen>
      <AppHeader eyebrow={`${t('deliveringTo')} · ${locationLabel(t, session)}`}
        title={t('allShops')}
        subtitle={t('shopsCount', { count: shops.length })} />
      <SearchBar label={t('searchShopList')} value={query}
        onChangeText={(v) => { setQuery(v); setLimit(60); }}
        placeholder={t('searchShopList')} />
      <LocationBanner />
      {showDirectoryStaleNotice({ demoMode: DEMO_MODE, isError: directoryQuery.isError }) ? (
        <>
          <Notice tone="warn" icon="alert-circle-outline">{t('networkError')}</Notice>
          <SecondaryButton label={t('retry')} icon="refresh"
            disabled={directoryQuery.isRefetching}
            onPress={() => { void directoryQuery.refetch(); }} />
        </>
      ) : null}
      <SegmentedControl
        value={view}
        onChange={(v) => setView(v as 'list' | 'map')}
        options={[
          { key: 'list', label: t('listView'), icon: 'format-list-bulleted' },
          { key: 'map', label: t('mapView'), icon: 'map-outline' },
        ]}
      />
      {view === 'map' ? (
        <ShopsMap
          shops={shops}
          centre={farmerPoint(session)}
          farmerPoint={hasLocation(session)
            ? { lat: session.latitude!, lng: session.longitude! } : null}
          approximateFarmerPoint={farmerPointIsApproximate(session)}
          onOpenShop={(id) => router.push(`/shop/${id}`)}
        />
      ) : null}
      {shops.length === 0 ? (
        <EmptyState title={t('noShops')} kind="search"
          {...(query !== '' ? {
            actionLabel: t('clearSearch'), actionIcon: 'close-circle-outline' as const,
            onAction: () => { setQuery(''); setLimit(60); },
          } : {})} />
      ) : null}
      {view === 'list' ? shops.slice(0, limit).map((s) => (
        <Card key={s.id} onPress={() => router.push(`/shop/${s.id}`)}
          accessibilityLabel={shopCardA11yLabel({
            name: s.name,
            meta: shopMetaLabel(t, s, farmerPointIsApproximate(session)),
            statusLabel: (() => {
              const badge = shopStatusBadge(shopStatus.get(s.id));
              return badge ? t(badge.labelKey) : undefined;
            })(),
          })}>
          <Row>
            <View style={{
              width: 48, height: 48, borderRadius: 16, alignItems: 'center',
              justifyContent: 'center', backgroundColor: tokens.okBg,
            }}>
              <Icon name="storefront-outline" size={25} color={tokens.okInk} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Body bold>{s.name}</Body>
              <Caption>{shopMetaLabel(t, s, farmerPointIsApproximate(session))}</Caption>
              {(() => {
                const badge = shopStatusBadge(shopStatus.get(s.id));
                return badge ? (
                  <View style={{ alignSelf: 'flex-start', marginTop: 2 }}>
                    <Badge label={t(badge.labelKey)} tone={badge.tone} icon={badge.icon} />
                  </View>
                ) : null;
              })()}
            </View>
          </Row>
        </Card>
      )) : null}
      {view === 'list' && shops.length > limit ? (
        <SecondaryButton
          label={`${t('showMore')} · ${t('shopsCount', { count: shops.length - limit })}`}
          icon="chevron-down" onPress={() => setLimit((n) => n + 60)} />
      ) : null}
    </Screen>
  );
}
