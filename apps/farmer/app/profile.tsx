import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Screen, AppHeader, Card, Title, Body, PrimaryButton, SecondaryButton,
  LanguagePicker, SectionTitle, Row, Caption, Icon, useTheme, type IconName,
  GoogleAccountSection,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, useGoogleLink, useSession } from '@rythulink/api';
import { useFarmer } from '../src/store';
import { locationLabel } from '../src/location';
import { AlertSwitch } from '../src/AlertPrompt';
import { stopPushes } from '../src/alerts';
import { profileGreetingName } from '../src/profileGreeting';

export default function Profile() {
  const { t } = useT();
  const theme = useTheme();
  const router = useRouter();
  const session = useSession();
  const setOrders = useFarmer((s) => s.setOrders);
  const name = session.name || (DEMO_MODE ? 'Demo Farmer 1' : t('profile'));
  // #563: greet with the full name as entered — never a guessed token
  // (last word = surname, or "1" for the demo farmer). No stored name
  // means no personalised greeting, not "Namaste, Profile".
  const greetingName = profileGreetingName(
    session.name || (DEMO_MODE ? 'Demo Farmer 1' : ''));
  const guest = !session.loggedIn;
  const google = useGoogleLink(session.loggedIn);
  const menu: { label: string; icon: IconName; go: () => void; danger?: boolean }[] = [
    { label: t('changeLocation'), icon: 'map-marker-outline', go: () => router.push('/location') },
    ...(guest ? [] : [
      { label: t('addresses'), icon: 'home-map-marker' as IconName, go: () => router.push('/addresses') },
      { label: t('orders'), icon: 'receipt-text-outline' as IconName, go: () => router.push('/orders') },
    ]),
    { label: t('help'), icon: 'help-circle-outline', go: () => router.push('/help') },
    { label: t('privacy'), icon: 'shield-lock-outline', go: () => router.push('/privacy') },
    { label: t('terms'), icon: 'file-document-outline', go: () => router.push('/terms') },
    { label: t('support'), icon: 'lifebuoy', go: () => router.push('/support') },
    ...(guest ? [] : [
      { label: t('deleteAccount'), icon: 'account-remove-outline' as IconName, danger: true, go: () => router.push('/delete-account') },
    ]),
  ];
  return (
    <Screen>
      <AppHeader eyebrow={t('profile')}
        title={guest || !greetingName ? t('profileTitle') : `${t('greeting')}, ${greetingName}`}
        subtitle={`${t('deliveringTo')} · ${locationLabel(t, session)}`} />
      <Card index={1}>
        <Row>
          <View style={{
            width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
            backgroundColor: theme.tint,
          }}>
            <Icon name="account-outline" size={32} color={theme.tintInk} />
          </View>
          <View style={{ flex: 1 }}>
            <Title>{guest ? t('guestTitle') : name}</Title>
            <Caption>{guest ? t('guestBenefits') : [session.phone || session.email, locationLabel(t, session)].filter(Boolean).join(' · ')}</Caption>
          </View>
        </Row>
      </Card>
      {guest ? (
        <PrimaryButton label={t('login')} icon="login"
          onPress={() => router.push('/login?next=/profile' as never)} />
      ) : null}
      <LanguagePicker />
      {guest ? null : <AlertSwitch />}
      {!guest ? (
        <GoogleAccountSection linked={google.linked} canUnlink={google.canUnlink} busy={google.busy}
          error={google.error ? t(google.error) : ''} notice={google.notice ? t(google.notice) : ''}
          onIdToken={google.link} onUnlink={google.unlink} onError={google.fail} />
      ) : null}
      <SectionTitle>{t('settings')}</SectionTitle>
      {menu.map((m) => (
        <SecondaryButton key={m.label} label={m.label} icon={m.icon} danger={m.danger} onPress={m.go} />
      ))}
      {!guest ? (
        <SecondaryButton label={t('logout')} icon="logout"
          onPress={() => {
            // Cart is preserved on purpose; the previous user's orders are not.
            // Stop order alerts for this account first, while still signed in.
            void stopPushes();
            session.logout();
            setOrders([]);
            router.replace('/home');
          }} />
      ) : null}
      <Body muted>{t('payShopDirect')}</Body>
    </Screen>
  );
}
