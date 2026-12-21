import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Card, Body, Caption, Row, Icon, Notice, PrimaryButton, SecondaryButton, showToast,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useSession } from '@rythulink/api';
import { hasLocation } from './location';
import { useGps } from './useGps';

/**
 * Shown until the farmer sets a location: shops are sorted from Suryapet
 * town as a fallback, and that must never be silent. GPS button triggers
 * the shared flow; manual village pick is one tap away.
 *
 * Compact (#280): actions side by side with the existing short labels so
 * nearby shops reach the Home first screen instead of starting below a
 * ~260dp banner card. Same strings, same behaviour.
 */
export function LocationBanner() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const { locating, gpsError, locate } = useGps(() =>
    showToast(t('locationSaved'), 'map-marker-check-outline'));
  if (hasLocation(session)) return null;
  return (
    <Card index={0} style={{ padding: 14, gap: 10 }}>
      <Row>
        <View style={{
          width: 44, height: 44, borderRadius: 14, alignItems: 'center',
          justifyContent: 'center', backgroundColor: '#C6F16D',
        }}>
          <Icon name="crosshairs-gps" size={24} color="#123524" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Body bold>{t('useLocationNearest')}</Body>
          <Caption>{t('useLocationNearestSub')}</Caption>
          <Caption>{t('gpsReason')}</Caption>
        </View>
      </Row>
      <View testID="location-banner-actions"
        style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            label={locating ? t('locating') : t('useLocation')}
            icon="crosshairs-gps" disabled={locating} onPress={locate} fill
          />
        </View>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label={t('pickVillage')} icon="home-map-marker" fill
            onPress={() => router.push('/location')}
          />
        </View>
      </View>
      {gpsError ? <Notice tone="warn" icon="alert-circle-outline">{gpsError}</Notice> : null}
    </Card>
  );
}
