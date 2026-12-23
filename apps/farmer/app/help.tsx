import React from 'react';
import { useRouter } from 'expo-router';
import { Screen, AppHeader, Card, Body, PrimaryButton, Notice } from '@rythulink/ui';
import { supportCopy, useT } from '@rythulink/i18n';
import { hasSupportContact, SUPPORT } from '@rythulink/api';

export default function Help() {
  const { t, lang } = useT();
  const router = useRouter();
  return (
    <Screen bottom={<PrimaryButton label={t('support')} icon="lifebuoy" onPress={() => router.push('/support')} />}>
      <AppHeader title={t('help')} />
      <Card index={1}><Body>{t('driverBeforePay')}</Body></Card>
      <Card index={1}><Body>{t('subsidisedPickupOnly')}</Body></Card>
      <Card index={1}><Body>{t('ureaAvailabilityOnly')}</Body></Card>
      <Notice tone={hasSupportContact() ? 'ok' : 'info'}>{supportCopy(lang, SUPPORT)}</Notice>
    </Screen>
  );
}
