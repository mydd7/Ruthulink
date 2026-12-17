import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Screen, AppHeader, PrimaryButton, SecondaryButton, TextField,
  SectionTitle, Notice, Body, FadeInView, Card, Row, Icon, tokens,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useSession } from '@rythulink/api';
import { locationLabel } from '../src/location';

export default function Setup() {
  const { t } = useT();
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const session = useSession();
  const [name, setName] = useState(session.name || '');

  return (
    <Screen bottom={<PrimaryButton label={t('continue')} icon="arrow-right" disabled={!name.trim()}
      onPress={() => { session.set({ name: name.trim() }); router.replace((typeof next === 'string' && /^\/(?!\/)/.test(next) ? next : '/home') as never); }} />}>
      <AppHeader eyebrow={t('welcome')} title={t('profileTitle')} subtitle={t('farmerHomeSub')} />
      <FadeInView index={1}>
        <TextField label={t('yourName')} icon="account-outline" value={name} onChangeText={setName}
          placeholder={t('namePlaceholder')} />
      </FadeInView>
      <SectionTitle>{t('yourVillage')}</SectionTitle>
      <Notice tone="info" icon="map-marker-outline">{t('locationReason')}</Notice>
      <Card index={2} onPress={() => router.push('/location')}>
        <Row>
          <Icon name="map-marker" size={26} color={tokens.okInk} />
          <Body bold>{locationLabel(t, session)}</Body>
        </Row>
        <Body muted>{t('changeLocation')}</Body>
      </Card>
      <SecondaryButton label={t('useCurrentLocation')} icon="crosshairs-gps"
        onPress={() => router.push('/location')} />
    </Screen>
  );
}
