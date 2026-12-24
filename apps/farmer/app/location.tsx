import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Screen, AppHeader, Card, Title, Body, Caption, Row, Icon, Notice,
  PrimaryButton, SecondaryButton, SearchBar, SectionHeader, Chip, Badge, tokens, showToast,
  EmptyState,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useQuery } from '@tanstack/react-query';
import {
  DEMO_MODE, SURYAPET_MANDALS, fetchVillages, useSession, type MandalInfo,
} from '@rythulink/api';
import { useGps } from '../src/useGps';
import { useGoBack } from '../src/useGoBack';
import { filterPlaces, visibleMandals } from '../src/locationSearch';
import { resolveVillageId } from '../src/villageId';
import { mandalCardLabel } from '../src/mandalCardLabel';

export default function LocationPicker() {
  const { t } = useT();
  const router = useRouter();
  // #617: no visible Back here — tab bar is hidden on /location and the
  // only exits (GPS / pick a village) change the saved location. Guarded
  // go-back like Help (#605); /home fallback, never a dead tap, and
  // leaving this way keeps the current location untouched.
  const goBack = useGoBack('/home');
  const session = useSession();
  const [mandalQuery, setMandalQuery] = useState('');
  const [villageQuery, setVillageQuery] = useState('');
  const [mandal, setMandal] = useState<MandalInfo | null>(
    SURYAPET_MANDALS.find((m) => m.name === session.mandal) ?? null,
  );
  // Collapsed to the selected mandal by default (#392) so the village
  // picker is not buried below all 23 mandal cards; tap it to expand.
  const [mandalsExpanded, setMandalsExpanded] = useState(false);

  const done = () => {
    showToast(t('locationSaved'), 'map-marker-check-outline');
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };
  const { locating, gpsError, locate } = useGps(done);

  // Backend village list so the pick carries its real ID into checkout
  // (#420); unresolved (offline/not loaded) stores '' — never a stale ID.
  const villagesQuery = useQuery({
    queryKey: ['villages'],
    enabled: !DEMO_MODE,
    queryFn: fetchVillages,
    staleTime: 24 * 60 * 60 * 1000,
  });

  const pickVillage = (village: string) => {
    if (!mandal) return;
    session.set({
      district: 'Suryapet', mandal: mandal.name, villageName: village,
      villageId: resolveVillageId(villagesQuery.data ?? [], mandal.name, village),
      latitude: mandal.lat, longitude: mandal.lng, locationSource: 'manual',
    });
    done();
  };

  const mandals = useMemo(() => filterPlaces(SURYAPET_MANDALS, mandalQuery, (m) => m.name),
    [mandalQuery]);
  const shownMandals = visibleMandals(mandals, mandal?.name ?? null, mandalQuery, mandalsExpanded);
  const collapsed = shownMandals.length < mandals.length;
  const villages = useMemo(() => filterPlaces(mandal?.villages ?? [], villageQuery, (v) => v),
    [mandal, villageQuery]);

  return (
    <Screen bottom={<SecondaryButton label={t('back')} icon="arrow-left" onPress={goBack} />}>
      <AppHeader eyebrow={t('deliveringTo')} title={t('locationTitle')} subtitle={t('locationSub')} />

      <Card index={1}>
        <Row>
          <View style={{
            width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
            backgroundColor: '#C6F16D',
          }}>
            <Icon name="crosshairs-gps" size={28} color="#123524" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Title>{t('useCurrentLocation')}</Title>
            <Caption>{t('gpsReason')}</Caption>
          </View>
        </Row>
        <PrimaryButton
          label={locating ? t('locating') : t('useCurrentLocation')}
          icon="crosshairs-gps" disabled={locating} onPress={locate}
        />
        {gpsError ? <Notice tone="warn" icon="alert-circle-outline">{gpsError}</Notice> : null}
      </Card>

      <SectionHeader title={t('orPickManually')} />

      <Caption>{t('district')}</Caption>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Chip label="Suryapet" icon="map-marker" selected />
        <Chip label={`Nalgonda · ${t('comingSoon')}`} icon="map-marker-outline" disabled />
        <Chip label={`Khammam · ${t('comingSoon')}`} icon="map-marker-outline" disabled />
      </View>

      <Caption>{t('mandal')}</Caption>
      <SearchBar label={t('searchMandal')} value={mandalQuery}
        onChangeText={setMandalQuery} placeholder={t('searchMandal')} />
      {mandals.length === 0 ? (
        <>
          <EmptyState title={t('noMandalMatch')} hint={t('locationSearchHint')} kind="search" />
          <SecondaryButton label={t('clearSearch')} icon="close-circle-outline"
            onPress={() => setMandalQuery('')} />
        </>
      ) : null}
      {shownMandals.map((m) => (
        <Card key={m.name} onPress={() => {
          // Tapping the selected card toggles the full list (#392);
          // picking a different mandal collapses again.
          if (mandal?.name === m.name && mandalQuery) { setMandalQuery(''); setMandalsExpanded(false); }
          else if (mandal?.name === m.name) setMandalsExpanded((v) => !v);
          else { setMandal(m); setVillageQuery(''); setMandalsExpanded(false); }
        }}
          accessibilityLabel={mandalCardLabel({
            name: m.name,
            villagesLabel: t('villagesCount', { count: m.villages.length }),
            selectedLabel: mandal?.name === m.name ? t('selected') : undefined,
          })}
          style={mandal?.name === m.name
            ? { borderWidth: 2, borderColor: tokens.okInk } : undefined}>
          <Row>
            <View style={{ flex: 1, gap: 2 }}>
              <Body bold>{m.name}</Body>
              <Caption>{t('villagesCount', { count: m.villages.length })}</Caption>
            </View>
            {mandal?.name === m.name
              ? <Badge label={collapsed ? t('changeVillage') : t('mandal')} tone="ok" icon="check" />
              : <Icon name="chevron-right" size={22} color={tokens.muted} />}
          </Row>
        </Card>
      ))}

      <Caption>{t('townVillage')}</Caption>
      {!mandal ? <Notice tone="info" icon="information-outline">{t('selectMandalFirst')}</Notice> : (
        <>
          <SearchBar label={t('searchVillage')} value={villageQuery}
            onChangeText={setVillageQuery} placeholder={t('searchVillage')} />
          {villages.length === 0 ? (
            <>
              <EmptyState title={t('noVillageMatch')} hint={t('locationSearchHint')} kind="search" />
              <SecondaryButton label={t('clearSearch')} icon="close-circle-outline"
                onPress={() => setVillageQuery('')} />
            </>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {villages.map((v) => (
              <Chip key={v} label={v} icon="home-map-marker"
                selected={session.villageName === v && session.mandal === mandal.name}
                onPress={() => pickVillage(v)} />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
