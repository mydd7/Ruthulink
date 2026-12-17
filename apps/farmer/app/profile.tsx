import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Screen, AppHeader, Card, Title, Body, PrimaryButton, SecondaryButton,
  LanguagePicker, SectionTitle, Row, Caption, Icon, useTheme, type IconName,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useSession } from '@rythulink/api';
import { locationLabel } from '../src/location';

export default function Profile() {
  const { t } = useT();
  const theme = useTheme();
  const router = useRouter();
  const session = useSession();
  const name = session.name || 'Demo Farmer 1';
  const menu: { label: string; icon: IconName; go: () => void; danger?: boolean }[] = [
    { label: t('changeLocation'), icon: 'map-marker-outline', go: () => router.push('/location') },
    { label: t('addresses'), icon: 'home-map-marker', go: () => router.push('/addresses') },
    { label: t('orders'), icon: 'receipt-text-outline', go: () => router.push('/orders') },
    { label: t('help'), icon: 'help-circle-outline', go: () => router.push('/help') },
    { label: t('privacy'), icon: 'shield-lock-outline', go: () => router.push('/privacy') },
    { label: t('terms'), icon: 'file-document-outline', go: () => router.push('/terms') },
    { label: t('support'), icon: 'lifebuoy', go: () => router.push('/support') },
    { label: t('deleteAccount'), icon: 'account-remove-outline', danger: true, go: () => router.push('/delete-account') },
  ];
  return (
    <Screen>
      <AppHeader eyebrow={t('profile')} title={`${t('greeting')}, ${name.split(' ').slice(-1)[0] ?? name} 🙏`}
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
            <Title>{name}</Title>
            <Caption>{session.phone || '9000000020'} · {locationLabel(t, session)}</Caption>
          </View>
        </Row>
      </Card>
      <LanguagePicker />
      <SectionTitle>{t('settings')}</SectionTitle>
      {menu.map((m) => (
        <SecondaryButton key={m.label} label={m.label} icon={m.icon} danger={m.danger} onPress={m.go} />
      ))}
      <SecondaryButton label={t('logout')} icon="logout"
        onPress={() => { session.logout(); router.replace('/'); }} />
      <Body muted>{t('payShopDirect')}</Body>
    </Screen>
  );
}
