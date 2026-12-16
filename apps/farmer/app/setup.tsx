import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Screen, AppHeader, PrimaryButton, SecondaryButton, TextField, Chip,
  SectionTitle, Notice, Body, FadeInView,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { demoVillages, useSession } from '@rythulink/api';

export default function Setup() {
  const { t, lang } = useT();
  const router = useRouter();
  const session = useSession();
  const [name, setName] = useState('Demo Farmer 1');
  const [villageId, setVillageId] = useState(session.villageId);
  const [locMsg, setLocMsg] = useState('');

  const useLocation = async () => {
    // Permission only when needed, with a plain reason shown first.
    try {
      const Location = require('expo-location') as {
        requestForegroundPermissionsAsync: () => Promise<{ status: string }>;
        getCurrentPositionAsync: () => Promise<{ coords: { latitude: number; longitude: number } }>;
      };
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') { setLocMsg(t('pickVillage')); return; }
      const pos = await Location.getCurrentPositionAsync();
      const nearest = [...demoVillages].sort((a, b) =>
        ((a.lat - pos.coords.latitude) ** 2 + (a.lng - pos.coords.longitude) ** 2) -
        ((b.lat - pos.coords.latitude) ** 2 + (b.lng - pos.coords.longitude) ** 2))[0]!;
      setVillageId(nearest.id);
    } catch { setLocMsg(t('pickVillage')); }
  };

  return (
    <Screen bottom={<PrimaryButton label={t('continue')} icon="arrow-right" disabled={!name.trim()}
      onPress={() => { session.set({ name, villageId }); router.replace('/home'); }} />}>
      <AppHeader eyebrow={t('welcome')} title={t('profileTitle')} subtitle={t('farmerHomeSub')} />
      <FadeInView index={1}>
        <TextField label={t('yourName')} icon="account-outline" value={name} onChangeText={setName}
          placeholder={t('namePlaceholder')} />
      </FadeInView>
      <SectionTitle>{t('yourVillage')}</SectionTitle>
      <Notice tone="info" icon="map-marker-outline">{t('locationReason')}</Notice>
      <SecondaryButton label={t('useLocation')} icon="crosshairs-gps" onPress={useLocation} />
      {locMsg ? <Body muted>{locMsg}</Body> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {demoVillages.map((v) => (
          <Chip key={v.id} label={lang === 'te' ? v.nameTe : v.name} icon="home-map-marker"
            selected={villageId === v.id} onPress={() => setVillageId(v.id)} />
        ))}
      </View>
    </Screen>
  );
}
