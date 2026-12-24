import React, { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, Body, Notice, PrimaryButton, Screen, SecondaryButton, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { ApiError, DEMO_MODE, SUPPORT, fetchMyDriver, isNetworkError, useSession } from '@rythulink/api';
import { driverWaitingState, type DriverWaitingState } from '../src/lib';

export default function Waiting() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // #667: a failed tel: open (no dialer app) used to be swallowed, so the
  // Call support tap looked dead for a suspended driver (cf. #603/#637).
  const [linkFailed, setLinkFailed] = useState(false);
  // Pending licence check vs admin suspension (#472): both are
  // approved=false, so read the profile status on arrival instead of
  // telling a suspended driver approval is a day away, forever.
  const [state, setState] = useState<DriverWaitingState>('pending');
  const checkedOnMount = useRef(false);

  // Pending accounts cannot bypass approval into the home screen; the only
  // way through is a live status check (demo mode excepted).
  const check = async (quiet = false) => {
    if (busy) return;
    if (DEMO_MODE) { if (!quiet) router.replace('/home'); return; }
    setBusy(true);
    if (!quiet) setMessage('');
    try {
      const profile = await fetchMyDriver();
      const next = driverWaitingState(profile);
      setState(next);
      if (next === 'approved') router.replace('/home');
      else if (!quiet) setMessage(next === 'suspended' ? t(SUPPORT.phone?.trim() ? 'driverSuspendedHint' : 'driverSuspendedHintUnavailable') : t('notApprovedYet'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) router.replace('/register');
      else if (!quiet) setMessage(isNetworkError(e) ? t('networkError') : t('errorGeneric'));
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
        title={suspended ? t('driverSuspended') : t('waitingApproval')} subtitle={t('deliveryHomeSub')} />
      {/* #585: the Banner subtitle already carries the approval hint; a
          Notice below it repeated the same string verbatim. */}
      <Banner index={1}
        icon={suspended ? 'account-off-outline' : 'card-account-details-outline'}
        title={suspended ? t('driverSuspended') : t('waitingApproval')}
        subtitle={suspended ? t(SUPPORT.phone?.trim() ? 'driverSuspendedHint' : 'driverSuspendedHintUnavailable') : t('waitingApprovalHint')} />
      {message ? <Notice tone="warn" icon="alert-circle-outline">{message}</Notice> : null}
      {/* #628: call action only for a configured real phone (#4); otherwise
          say support details are being set up instead of a fake number. */}
      {linkFailed ? <Notice tone="warn" icon="alert-circle-outline">{t('errorGeneric')}</Notice> : null}
      {suspended && SUPPORT.phone?.trim() ? (
        <SecondaryButton label={`${t('call')}: ${SUPPORT.phone.trim()}`} icon="phone-outline"
          onPress={() => {
            setLinkFailed(false);
            Linking.openURL(`tel:${SUPPORT.phone?.trim()}`).catch(() => setLinkFailed(true));
          }} />
      ) : null}
      {DEMO_MODE ? <Body muted>{t('demoMode')}</Body> : null}
      <SecondaryButton label={t('logout')} icon="logout"
        onPress={() => { session.logout(); router.replace('/'); }} />
    </Screen>
  );
}
