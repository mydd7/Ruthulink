import React from 'react';
import { Screen, AppHeader, Card, Body, PrimaryButton } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useGoBack } from '../src/useGoBack';

export default function Page() {
  const { t } = useT();
  const goBack = useGoBack('/profile');
  return (
    <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={goBack} />}>
      <AppHeader title={t('privacy')} />
      <Card index={1}><Body>{t('privacyBody')}</Body></Card>
    </Screen>
  );
}
