import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, Body, Card, LanguagePicker, Notice, PrimaryButton, Screen,
  SecondaryButton, SectionTitle, Row, Caption, Icon, Title, useTheme, type IconName, GoogleAccountSection,
} from '@rythulink/ui';
<<<<<<< HEAD
import { useT, type TranslationKey } from '@rythulink/i18n';
import { ApiError, DEMO_MODE, SUPPORT, api, useGoogleLink, useSession } from '@rythulink/api';
=======
import { supportCopy, useT, type TranslationKey } from '@rythulink/i18n';
import { SUPPORT, useGoogleLink, useSession } from '@rythulink/api';
import { syncAction } from './lib';
>>>>>>> pr/632

function useGoBack(fallback: string) {
  const router = useRouter();
  return () => {
    try {
      if (router.canGoBack()) router.back();
      else router.replace(fallback);
    } catch { router.replace(fallback); }
  };
}

export function ProfileScreen({ titleKey, displayName, children, onLogout }: { titleKey: TranslationKey; displayName: string; children?: React.ReactNode; onLogout?: () => void }) {
  const { t } = useT();
  const theme = useTheme();
  const router = useRouter();
  const session = useSession();
  const google = useGoogleLink(session.loggedIn);
  const menu: { label: string; icon: IconName; go: () => void; danger?: boolean }[] = [
    { label: t('privacy'), icon: 'shield-lock-outline', go: () => router.push('/privacy') },
    { label: t('terms'), icon: 'file-document-outline', go: () => router.push('/terms') },
    { label: t('support'), icon: 'lifebuoy', go: () => router.push('/support') },
    { label: t('deleteAccount'), icon: 'account-remove-outline', danger: true, go: () => router.push('/delete-account') },
  ];
  return (
    <Screen bottom={(
      <PrimaryButton label={t('logout')} icon="logout" onPress={() => { onLogout?.(); session.logout(); router.replace('/'); }} />
    )}>
      <AppHeader eyebrow={t('profile')} title={t('greeting')} subtitle={t(titleKey)} />
      <Card index={1}>
        <Row>
          <View style={{
            width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
            backgroundColor: theme.tint,
          }}>
            <Icon name="account-outline" size={32} color={theme.tintInk} />
          </View>
          <View style={{ flex: 1 }}>
            <Title>{session.name || displayName}</Title>
            {session.phone || session.email ? <Caption>{session.phone || session.email}</Caption> : null}
          </View>
        </Row>
      </Card>
      {children}
      <LanguagePicker />
      <GoogleAccountSection linked={google.linked} canUnlink={google.canUnlink} busy={google.busy}
        error={google.error ? t(google.error) : ''} notice={google.notice ? t(google.notice) : ''}
        onIdToken={google.link} onUnlink={google.unlink} onError={google.fail} />
      <SectionTitle>{t('settings')}</SectionTitle>
      {menu.map((m) => (
        <SecondaryButton key={m.label} label={m.label} icon={m.icon} danger={m.danger} onPress={m.go} />
      ))}
    </Screen>
  );
}

export function InfoScreen({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t } = useT();
  const goBack = useGoBack('/profile');
  return (
    <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={goBack} />}>
      <AppHeader title={t(kind)} subtitle={t('shopHomeSub')} />
      <Card index={1}><Body>{kind === 'privacy' ? t('privacyBody') : t('termsBody')}</Body></Card>
    </Screen>
  );
}

export function SupportScreen() {
  const { t, lang } = useT();
  const goBack = useGoBack('/profile');
<<<<<<< HEAD
  // #613: a failed tel:/mailto: open (no dialer/mail app) used to be
  // swallowed, so the tap looked dead exactly when the shop owner needed help.
  const [linkFailed, setLinkFailed] = useState(false);
  const open = (url: string) => {
    setLinkFailed(false);
    Linking.openURL(url).catch(() => setLinkFailed(true));
  };
=======
  const open = (url: string) => { Linking.openURL(url).catch(() => undefined); };
  // #628: no fake contact — actions render only for configured channels
  // (real values land in SUPPORT under #4); copy says "being set up" until then.
  const phone = SUPPORT.phone?.trim() || null;
  const email = SUPPORT.email?.trim() || null;
>>>>>>> pr/632
  return (
    <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={goBack} />}>
      <AppHeader title={t('support')} subtitle={t('shopHomeSub')} />
      <Card index={1}>
        <Body>{supportCopy(lang, SUPPORT)}</Body>
      </Card>
<<<<<<< HEAD
      {linkFailed ? <Notice tone="warn" icon="alert-circle-outline">{t('errorGeneric')}</Notice> : null}
      <SecondaryButton label={`${t('call')}: ${SUPPORT.phone}`} icon="phone-outline"
        onPress={() => open(`tel:${SUPPORT.phone}`)} />
      <SecondaryButton label={SUPPORT.email} icon="email-outline" onPress={() => open(`mailto:${SUPPORT.email}`)} />
=======
      {phone ? (
        <SecondaryButton label={`${t('call')}: ${phone}`} icon="phone-outline"
          onPress={() => open(`tel:${phone}`)} />
      ) : null}
      {email ? (
        <SecondaryButton label={email} icon="email-outline" onPress={() => open(`mailto:${email}`)} />
      ) : null}
>>>>>>> pr/632
    </Screen>
  );
}

export function DeleteAccountScreen() {
  const { t } = useT();
  const router = useRouter();
  const goBack = useGoBack('/profile');
  const session = useSession();
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (deleted) {
    return (
      <Screen bottom={<PrimaryButton label={t('continue')} icon="arrow-right" onPress={() => router.replace('/')} />}>
        <AppHeader title={t('deleteAccount')} />
        <Notice tone="ok" icon="check-circle-outline">{t('deleted')}</Notice>
      </Screen>
    );
  }
  return (
    <Screen bottom={<PrimaryButton label={t('cancel')} icon="close" onPress={goBack} />}>
      <AppHeader title={t('deleteAccount')} />
      <Notice icon="alert-circle-outline">{t('deleteAccountHint')}</Notice>
      {error ? <Notice tone="warn" icon="alert-circle-outline">{error}</Notice> : null}
      <SecondaryButton
        label={busy ? t('loading') : t('deleteConfirm')} icon="account-remove-outline"
        danger disabled={busy}
        onPress={() => {
          if (busy) return;
          setBusy(true);
          setError('');
          // Never queue deletion (#454, same rule as the farmer app): the
          // offline queue returned 'queued', the screen still said
          // "deleted" and logged out, and the replay then had no token —
          // the account stayed live on the server. Only the server's
          // deleted:true counts; any failure stays logged in and says
          // the account was not deleted.
          void (async () => {
            if (!DEMO_MODE) {
              try {
                const res = await api<{ deleted?: boolean }>('/me', { method: 'DELETE' });
                if (!res?.deleted) { setError(t('deleteFailed')); setBusy(false); return; }
              } catch (e) {
                if (e instanceof ApiError && e.status === 409) setError(t('deleteBlockedLiveOrders'));
                else if (e instanceof ApiError) setError(t('deleteFailed'));
                else setError(t('deleteOffline'));
                setBusy(false); return;
              }
            }
            session.logout();
            setBusy(false);
            setDeleted(true);
          })();
        }}
      />
    </Screen>
  );
}
