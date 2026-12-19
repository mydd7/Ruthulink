import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Card, Title, Caption, Row, Icon, Notice, PrimaryButton, SecondaryButton, showToast,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useSession } from '@rythulink/api';
import { hasLocation } from './location';
import { useGps } from './useGps';

/**
 * Shown until the farmer sets a location: shops are sorted from Suryapet
 * town as a fallback, and that must never be silent. GPS button triggers
 * the shared flow; manual village pick is one tap away.
 */
export function LocationBanner() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const { locating, gpsError, locate } = useGps(() =>
    showToast(t('locationSaved'), 'map-marker-check-outline'));
  if (hasLocation(session)) return null;
  return (
    <Card index={0}>
      <Row>
        <View style={{
          width: 52, height: 52, borderRadius: 18, alignItems: 'center',
          justifyContent: 'center', backgroundColor: '#C6F16D',
        }}>
          <Icon name="crosshairs-gps" size={28} color="#123524" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Title>{t('useLocationNearest')}</Title>
          <Caption>{t('useLocationNearestSub')}</Caption>
          <Caption>{t('gpsReason')}</Caption>
        </View>
      </Row>
      <PrimaryButton
        label={locating ? t('locating') : t('useCurrentLocation')}
        icon="crosshairs-gps" disabled={locating} onPress={locate}
      />
      <SecondaryButton
        label={t('pickVillageInstead')} icon="home-map-marker"
        onPress={() => router.push('/location')}
      />
      {gpsError ? <Notice tone="warn" icon="alert-circle-outline">{gpsError}</Notice> : null}
    </Card>
  );
}
