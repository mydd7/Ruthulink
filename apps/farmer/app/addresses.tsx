import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Screen, AppHeader, Card, Body, PrimaryButton, TextField, Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useSession } from '@rythulink/api';
import { locationLabel } from '../src/location';
import { useFarmer } from '../src/store';
import { addressSaveValue, syncAddressDraft } from '../src/addressDraft';
import { addressSaveNotice } from '../src/addressSave';

export default function Addresses() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const { address, setAddress } = useFarmer();
  const [draft, setDraft] = useState(address);
  const [edited, setEdited] = useState(false);
  const [saved, setSaved] = useState(false);
  // Checkout edits the store address directly: an untouched draft follows
  // it, so Save here can never overwrite a newer address with stale text.
  useEffect(() => {
    setDraft((d) => syncAddressDraft(d, address, edited));
  }, [address, edited]);
  const notice = addressSaveNotice(draft, address, saved && draft.trim() !== '');
  return (
    <Screen bottom={<PrimaryButton label={t('save')} icon="content-save-outline" onPress={() => { const v = addressSaveValue(draft); setAddress(v); setDraft(v); setEdited(false); setSaved(v !== ''); }} />}>
      <AppHeader title={t('addresses')} />
      <Card index={1} onPress={() => router.push('/location')}><Body>{locationLabel(t, session)} · {t('changeLocation')}</Body></Card>
      <TextField label={t('address')} icon="map-marker-outline" value={draft} onChangeText={(v) => { setDraft(v); setEdited(v.trim() !== address.trim()); }} placeholder={t('addressPlaceholder')} />
      {notice === 'saved' ? <Notice tone="ok">{t('saved')}</Notice> : null}
      {notice === 'unsaved' ? <Notice tone="warn" icon="alert-circle-outline">{t('unsaved')}</Notice> : null}
      <PrimaryButton label={t('profile')} icon="account-outline" onPress={() => router.push('/profile')} />
    </Screen>
  );
}
