import React from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, AppHeader, Card, Body, PrimaryButton, SecondaryButton } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { SUPPORT } from '@rythulink/api';

export default function Support() {
  const { t } = useT();
  const router = useRouter();
  return (
    <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={() => router.back()} />}>
      <AppHeader title={t('support')} />
      <Card index={1}><Body>{t('supportBody', { phone: SUPPORT.phone, officer: SUPPORT.officer, email: SUPPORT.email })}</Body></Card>
      <SecondaryButton label={`${t('call')} ${SUPPORT.phone}`} icon="phone-outline"
        onPress={() => { Linking.openURL(`tel:${SUPPORT.phone}`).catch(() => undefined); }} />
    </Screen>
  );
}
