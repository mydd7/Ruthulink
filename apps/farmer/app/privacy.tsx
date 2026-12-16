import React from 'react';
import { useRouter } from 'expo-router';
import { Screen, AppHeader, Card, Body, PrimaryButton } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';

export default function Page() {
  const { t } = useT();
  const router = useRouter();
  return (
    <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={() => router.back()} />}>
      <AppHeader title={t('privacy')} />
      <Card index={1}><Body>{t('privacyBody')}</Body></Card>
    </Screen>
  );
}
