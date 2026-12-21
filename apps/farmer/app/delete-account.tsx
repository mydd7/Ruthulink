import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Screen, AppHeader, Card, Body, PrimaryButton, SecondaryButton, Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { ApiError, api, useSession, DEMO_MODE } from '@rythulink/api';
import { useFarmer } from '../src/store';

export default function DeleteAccount() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<'blocked' | 'offline' | 'failed' | null>(null);
  const setOrders = useFarmer((s) => s.setOrders);
  const del = async () => {
    if (busy) return;
    setBusy(true); setNotice(null);
    if (!DEMO_MODE) {
      // Backend route is DELETE /me. Never queue deletion: after logout the
      // replay has no token (401 forever) and a 409 would be dropped, yet
      // the farmer was told "deleted". Only the server's deleted:true
      // counts; any failure stays logged in and says not deleted.
      try {
        const res = await api<{ deleted?: boolean }>('/me', { method: 'DELETE' });
        if (!res?.deleted) { setNotice('failed'); setBusy(false); return; }
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) setNotice('blocked');
        else if (e instanceof ApiError) setNotice('failed');
        else setNotice('offline');
        setBusy(false); return;
      }
    }
    session.logout(); setOrders([]); setBusy(false); setDone(true);
  };
  return (
    <Screen bottom={done
      ? <PrimaryButton label={t('continue')} icon="arrow-right" onPress={() => router.replace('/')} />
      : <PrimaryButton label={busy ? t('loading') : t('deleteConfirm')} icon="account-remove-outline" disabled={busy} onPress={del} />}>
      <AppHeader title={t('deleteAccount')} />
      <Card index={1}><Body>{t('deleteAccountHint')}</Body></Card>
      {notice ? <Notice tone="warn" icon="alert-circle-outline">{t(notice === 'blocked' ? 'deleteBlockedLiveOrders' : notice === 'offline' ? 'deleteOffline' : 'deleteFailed')}</Notice> : null}
      {done ? <Notice tone="ok">{t('deleted')}</Notice> : (
        <SecondaryButton label={t('cancel')} icon="close" disabled={busy} onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/profile'); }} />
      )}
    </Screen>
  );
}
