import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  AppHeader, Body, Notice, PrimaryButton, Screen, SecondaryButton, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { ApiError, DEMO_MODE, fetchMyShop, isNetworkError, useSession } from '@rythulink/api';
import { shopWaitingState, waitingCheckErrorKey, type ShopWaitingState } from '../src/orders';

export default function Waiting() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // Pending licence check vs admin suspension (#422): both are
  // approved=false, so read the profile status on arrival instead of
  // telling a suspended owner approval is a day away, forever.
  const [state, setState] = useState<ShopWaitingState>('pending');
  const checkedOnMount = useRef(false);

  // Pending accounts cannot bypass approval into the home screen; the only
  // way through is a live status check (demo mode excepted).
  const check = async (quiet = false) => {
    if (busy) return;
    if (DEMO_MODE) { if (!quiet) router.replace('/home'); return; }
    setBusy(true);
    if (!quiet) setMessage('');
    try {
      const profile = await fetchMyShop();
      const next = shopWaitingState(profile);
      setState(next);
      if (next === 'approved') router.replace('/home');
      else if (!quiet) setMessage(next === 'suspended' ? t('shopSuspendedHint') : t('notApprovedYet'));
    } catch (e) {
      const status = e instanceof ApiError ? e.status : undefined;
      if (status === 404) router.replace('/claim');
      else {
        // Even the quiet arrival check announces failure (#635): the
        // default pending copy must not read as confirmed when the
        // check never completed.
        const key = waitingCheckErrorKey({ network: isNetworkError(e), status });
        if (key) setMessage(t(key));
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (checkedOnMount.current) return;
    checkedOnMount.current = true;
    void check(true);
    // Mount-only status read; the button re-checks on demand.
  }, []);

  const suspended = state === 'suspended';
  return (
    <Screen bottom={(
      <PrimaryButton label={busy ? t('loading') : t('checkApproval')} icon="refresh"
        disabled={busy} onPress={() => { void check(); }} />
    )}>
      <AppHeader eyebrow={t('welcome')}
        title={suspended ? t('shopSuspended') : t('waitingApproval')} subtitle={t('promoSub')} />
      <Banner index={1}
        icon={suspended ? 'store-off-outline' : 'card-account-details-outline'}
        title={suspended ? t('shopSuspended') : t('waitingApproval')}
        subtitle={suspended ? t('shopSuspendedHint') : t('waitingApprovalHint')} />
      {message ? <Notice tone="warn" icon="alert-circle-outline">{message}</Notice> : null}
      {DEMO_MODE ? <Body muted>{t('demoMode')}</Body> : null}
      <SecondaryButton label={t('logout')} icon="logout"
        onPress={() => { session.logout(); router.replace('/'); }} />
    </Screen>
  );
}
