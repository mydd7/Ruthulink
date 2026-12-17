import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Screen, AppHeader, Card, Body, PrimaryButton, SecondaryButton, Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { ApiError, api, queueAction, useSession, DEMO_MODE } from '@rythulink/api';
import { useFarmer } from '../src/store';

export default function DeleteAccount() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const setOrders = useFarmer((s) => s.setOrders);
  const del = async () => {
    if (busy) return;
    setBusy(true);
    if (!DEMO_MODE) {
      // Backend route is DELETE /me. Queue only on network failure; a 4xx
      // (e.g. already deleted) must not replay forever.
      try { await api('/me', { method: 'DELETE' }); }
      catch (e) { if (!(e instanceof ApiError)) queueAction({ path: '/me', method: 'DELETE' }); }
    }
    session.logout(); setOrders([]); setBusy(false); setDone(true);
  };
  return (
    <Screen bottom={done
      ? <PrimaryButton label={t('continue')} icon="arrow-right" onPress={() => router.replace('/')} />
      : <PrimaryButton label={busy ? t('loading') : t('deleteConfirm')} icon="account-remove-outline" disabled={busy} onPress={del} />}>
      <AppHeader title={t('deleteAccount')} />
      <Card index={1}><Body>{t('deleteAccountHint')}</Body></Card>
      {done ? <Notice tone="ok">{t('deleted')}</Notice> : (
        <SecondaryButton label={t('cancel')} icon="close" disabled={busy} onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/profile'); }} />
      )}
    </Screen>
  );
}
