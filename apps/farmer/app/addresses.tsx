import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Screen, AppHeader, Card, Body, PrimaryButton, TextField, Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { demoVillages, useSession } from '@rythulink/api';
import { useFarmer } from '../src/store';

export default function Addresses() {
  const { t, lang } = useT();
  const router = useRouter();
  const session = useSession();
  const { address, setAddress } = useFarmer();
  const [draft, setDraft] = useState(address);
  const [saved, setSaved] = useState(false);
  const village = demoVillages.find((v) => v.id === session.villageId) ?? demoVillages[0]!;
  return (
    <Screen bottom={<PrimaryButton label={t('save')} icon="content-save-outline" onPress={() => { setAddress(draft); setSaved(true); }} />}>
      <AppHeader title={t('addresses')} />
      <Card index={1}><Body>{lang === 'te' ? village.nameTe : village.name} · {village.mandal}</Body></Card>
      <TextField label={t('address')} icon="map-marker-outline" value={draft} onChangeText={setDraft} placeholder={t('addressPlaceholder')} />
      {saved ? <Notice tone="ok">{t('saved')}</Notice> : null}
      <PrimaryButton label={t('profile')} icon="account-outline" onPress={() => router.push('/profile')} />
    </Screen>
  );
}
