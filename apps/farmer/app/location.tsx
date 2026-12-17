import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import {
  Screen, AppHeader, Card, Title, Body, Caption, Row, Icon, Notice,
  PrimaryButton, SearchBar, SectionHeader, Chip, Badge, tokens, showToast,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { SURYAPET_MANDALS, nearestMandal, useSession, type MandalInfo } from '@rythulink/api';

export default function LocationPicker() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [mandalQuery, setMandalQuery] = useState('');
  const [villageQuery, setVillageQuery] = useState('');
  const [mandal, setMandal] = useState<MandalInfo | null>(
    SURYAPET_MANDALS.find((m) => m.name === session.mandal) ?? null,
  );

  const done = () => {
    showToast(t('locationSaved'), 'map-marker-check-outline');
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };

  const useGps = async () => {
    setGpsError('');
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') { setGpsError(t('gpsDenied')); return; }
      // getCurrentPositionAsync can hang indefinitely indoors; race a
      // timeout and fall back to the last known position.
      const pos = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('gps-timeout')), 15_000)),
      ]).catch(async () => {
        const last = await Location.getLastKnownPositionAsync().catch(() => null);
        if (!last) throw new Error('gps-unavailable');
        return last;
      });
      const { latitude, longitude } = pos.coords;
      const near = nearestMandal(latitude, longitude);
      let villageName = '';
      try {
        const places = await Location.reverseGeocodeAsync({ latitude, longitude });
        villageName = places[0]?.city ?? places[0]?.subregion ?? '';
      } catch { /* label is optional; exact coords are what matter */ }
      session.set({
        district: 'Suryapet', mandal: near.name, villageName,
        latitude, longitude, locationSource: 'gps',
      });
      done();
    } catch {
      setGpsError(t('gpsFailed'));
    } finally {
      setLocating(false);
    }
  };

  const pickVillage = (village: string) => {
    if (!mandal) return;
    session.set({
      district: 'Suryapet', mandal: mandal.name, villageName: village,
      latitude: mandal.lat, longitude: mandal.lng, locationSource: 'manual',
    });
    done();
  };

  const mandals = useMemo(() => SURYAPET_MANDALS.filter((m) =>
    m.name.toLowerCase().includes(mandalQuery.toLowerCase())), [mandalQuery]);
  const villages = useMemo(() => (mandal?.villages ?? []).filter((v) =>
    v.toLowerCase().includes(villageQuery.toLowerCase())), [mandal, villageQuery]);

  return (
    <Screen>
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
          icon="crosshairs-gps" disabled={locating} onPress={useGps}
        />
        {gpsError ? <Notice tone="warn" icon="alert-circle-outline">{gpsError}</Notice> : null}
      </Card>

      <SectionHeader title={t('orPickManually')} />

      <Caption>{t('district')}</Caption>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Chip label="Suryapet" icon="map-marker" selected onPress={() => undefined} />
        <Chip label={`Nalgonda · ${t('comingSoon')}`} icon="map-marker-outline" disabled />
        <Chip label={`Khammam · ${t('comingSoon')}`} icon="map-marker-outline" disabled />
      </View>

      <Caption>{t('mandal')}</Caption>
      <SearchBar label={t('searchMandal')} value={mandalQuery}
        onChangeText={setMandalQuery} placeholder={t('searchMandal')} />
      {mandals.map((m) => (
        <Card key={m.name} onPress={() => { setMandal(m); setVillageQuery(''); }}
          style={mandal?.name === m.name
            ? { borderWidth: 2, borderColor: tokens.okInk } : undefined}>
          <Row>
            <View style={{ flex: 1, gap: 2 }}>
              <Body bold>{m.name}</Body>
              <Caption>{t('villagesCount', { count: m.villages.length })}</Caption>
            </View>
            {mandal?.name === m.name
              ? <Badge label={t('mandal')} tone="ok" icon="check" />
              : <Icon name="chevron-right" size={22} color={tokens.muted} />}
          </Row>
        </Card>
      ))}

      <Caption>{t('townVillage')}</Caption>
      {!mandal ? <Notice tone="info" icon="information-outline">{t('selectMandalFirst')}</Notice> : (
        <>
          <SearchBar label={t('searchVillage')} value={villageQuery}
            onChangeText={setVillageQuery} placeholder={t('searchVillage')} />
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
