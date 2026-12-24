import React, { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, Body, Notice, PrimaryButton, Screen, SecondaryButton, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { ApiError, DEMO_MODE, SUPPORT, fetchMyShop, isNetworkError, useSession } from '@rythulink/api';
import { shopWaitingState, waitingCheckErrorKey, type ShopWaitingState } from '../src/orders';

export default function Waiting() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // #677: a failed tel: open (no dialer app) used to be swallowed, so the
  // Call support tap looked dead for a suspended shop owner (cf. #613).
  const [linkFailed, setLinkFailed] = useState(false);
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
      else if (!quiet) setMessage(next === 'suspended' ? t(SUPPORT.phone?.trim() ? 'shopSuspendedHint' : 'shopSuspendedHintUnavailable') : t('notApprovedYet'));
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
      {/* Header names the app; the Banner below carries the state + hint
          once. promoSub is farmer copy ("You pay the shop directly") and
          must not be shown to the shop owner (#595). */}
      <AppHeader eyebrow={t('welcome')}
        title={t('appShop')} subtitle={t('shopHomeSub')} />
      <Banner index={1}
        icon={suspended ? 'store-off-outline' : 'card-account-details-outline'}
        title={suspended ? t('shopSuspended') : t('waitingApproval')}
        subtitle={suspended ? t(SUPPORT.phone?.trim() ? 'shopSuspendedHint' : 'shopSuspendedHintUnavailable') : t('waitingApprovalHint')} />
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
