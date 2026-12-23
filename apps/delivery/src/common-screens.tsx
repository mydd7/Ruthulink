import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader, Body, Card, LanguagePicker, Notice, PrimaryButton, Screen,
  SecondaryButton, SectionTitle, Row, Caption, Icon, Title, useTheme, type IconName, GoogleAccountSection,
} from '@rythulink/ui';
import { supportCopy, useT, type TranslationKey } from '@rythulink/i18n';
import { SUPPORT, useGoogleLink, useSession } from '@rythulink/api';
import { syncAction } from './lib';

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
      <AppHeader title={t(kind)} subtitle={t('promoSub')} />
      <Card index={1}><Body>{kind === 'privacy' ? t('privacyBody') : t('termsBody')}</Body></Card>
    </Screen>
  );
}

export function SupportScreen() {
  const { t, lang } = useT();
  const goBack = useGoBack('/profile');
  const open = (url: string) => { Linking.openURL(url).catch(() => undefined); };
  // #628: no fake contact — actions render only for configured channels
  // (real values land in SUPPORT under #4); copy says "being set up" until then.
  const phone = SUPPORT.phone?.trim() || null;
  const email = SUPPORT.email?.trim() || null;
  return (
    <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={goBack} />}>
      <AppHeader title={t('support')} subtitle={t('promoSub')} />
      <Card index={1}>
        <Body>{supportCopy(lang, SUPPORT)}</Body>
      </Card>
      {phone ? (
        <SecondaryButton label={`${t('call')}: ${phone}`} icon="phone-outline"
          onPress={() => open(`tel:${phone}`)} />
      ) : null}
      {email ? (
        <SecondaryButton label={email} icon="email-outline" onPress={() => open(`mailto:${email}`)} />
      ) : null}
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
          void syncAction('/me', 'DELETE').then((result) => {
            setBusy(false);
            if (result === 'error') { setError(t('errorGeneric')); return; }
            session.logout();
            setDeleted(true);
          });
        }}
      />
    </Screen>
  );
}
