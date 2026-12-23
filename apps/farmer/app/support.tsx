import React from 'react';
import { Linking } from 'react-native';
import { Screen, AppHeader, Card, Body, PrimaryButton, SecondaryButton } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { SUPPORT } from '@rythulink/api';
import { useGoBack } from '../src/useGoBack';

export default function Support() {
  const { t } = useT();
  const goBack = useGoBack('/profile');
  const open = (url: string) => { Linking.openURL(url).catch(() => undefined); };
  return (
    <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={goBack} />}>
      <AppHeader title={t('support')} />
      <Card index={1}><Body>{t('supportBody', { phone: SUPPORT.phone, officer: SUPPORT.officer, email: SUPPORT.email })}</Body></Card>
      <SecondaryButton label={`${t('call')} ${SUPPORT.phone}`} icon="phone-outline"
        onPress={() => open(`tel:${SUPPORT.phone}`)} />
      <SecondaryButton label={SUPPORT.email} icon="email-outline"
        onPress={() => open(`mailto:${SUPPORT.email}`)} />
    </Screen>
  );
}
