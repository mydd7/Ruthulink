import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  AppHeader, Body, Notice, PrimaryButton, Screen, SecondaryButton, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { ApiError, DEMO_MODE, fetchMyDriver, isNetworkError, useSession } from '@rythulink/api';

export default function Waiting() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  // Pending accounts cannot bypass approval into the home screen; the only
  // way through is a live status check (demo mode excepted).
  const check = async () => {
    if (busy) return;
    if (DEMO_MODE) { router.replace('/home'); return; }
    setBusy(true);
    setMessage('');
    try {
      const profile = await fetchMyDriver();
      if (profile.approved) router.replace('/home');
      else setMessage(t('notApprovedYet'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) router.replace('/register');
      else setMessage(isNetworkError(e) ? t('networkError') : t('errorGeneric'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen bottom={(
      <PrimaryButton label={busy ? t('loading') : t('checkApproval')} icon="refresh"
        disabled={busy} onPress={check} />
    )}>
      <AppHeader eyebrow={t('welcome')} title={t('waitingApproval')} subtitle={t('promoSub')} />
      <Banner index={1} icon="card-account-details-outline" title={t('waitingApproval')} subtitle={t('waitingApprovalHint')} />
      <Notice tone="info" icon="shield-check-outline">{t('waitingApprovalHint')}</Notice>
      {message ? <Notice tone="warn" icon="alert-circle-outline">{message}</Notice> : null}
      {DEMO_MODE ? <Body muted>{t('demoMode')}</Body> : null}
      <SecondaryButton label={t('logout')} icon="logout"
        onPress={() => { session.logout(); router.replace('/'); }} />
    </Screen>
  );
}
