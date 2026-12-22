import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Screen, AppHeader, Card, Body, PrimaryButton, TextField, Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useSession } from '@rythulink/api';
import { locationLabel } from '../src/location';
import { useFarmer } from '../src/store';
import { addressSaveNotice } from '../src/addressSave';

export default function Addresses() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const { address, setAddress } = useFarmer();
  const [draft, setDraft] = useState(address);
  const [saved, setSaved] = useState(false);
  const notice = addressSaveNotice(draft, address, saved);
  return (
    <Screen bottom={<PrimaryButton label={t('save')} icon="content-save-outline" onPress={() => { setAddress(draft.trim()); setSaved(true); }} />}>
      <AppHeader title={t('addresses')} />
      <Card index={1} onPress={() => router.push('/location')}><Body>{locationLabel(t, session)} · {t('changeLocation')}</Body></Card>
      <TextField label={t('address')} icon="map-marker-outline" value={draft} onChangeText={setDraft} placeholder={t('addressPlaceholder')} />
      {notice === 'saved' ? <Notice tone="ok">{t('saved')}</Notice> : null}
      {notice === 'unsaved' ? <Notice tone="warn" icon="alert-circle-outline">{t('unsaved')}</Notice> : null}
      <PrimaryButton label={t('profile')} icon="account-outline" onPress={() => router.push('/profile')} />
    </Screen>
  );
}
