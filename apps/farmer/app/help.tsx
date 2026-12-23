import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
<<<<<<< HEAD
import { Screen, AppHeader, Card, Body, PrimaryButton, SecondaryButton, Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { SUPPORT } from '@rythulink/api';
import { useGoBack } from '../src/useGoBack';
=======
import { Screen, AppHeader, Card, Body, PrimaryButton, Notice } from '@rythulink/ui';
import { supportCopy, useT } from '@rythulink/i18n';
import { hasSupportContact, SUPPORT } from '@rythulink/api';
>>>>>>> pr/632

export default function Help() {
  const { t, lang } = useT();
  const router = useRouter();
  // #605: Help was the only info screen with no in-app Back — the tab
  // bar is hidden here and iPhone has no hardware back, so the farmer
  // had only the edge-swipe gesture. Same guarded go-back as
  // Privacy/Terms/Support (#470): /profile fallback, never a dead tap.
  const goBack = useGoBack('/profile');
  return (
    <Screen bottom={(
      <View style={{ gap: 10 }}>
        <PrimaryButton label={t('support')} icon="lifebuoy" onPress={() => router.push('/support')} />
        <SecondaryButton label={t('back')} icon="arrow-left" onPress={goBack} />
      </View>
    )}>
      <AppHeader title={t('help')} />
      <Card index={1}><Body>{t('driverBeforePay')}</Body></Card>
<<<<<<< HEAD
      <Card index={2}><Body>{t('subsidisedPickupOnly')}</Body></Card>
      <Card index={3}><Body>{t('ureaAvailabilityOnly')}</Body></Card>
      <Notice tone="ok">{t('supportBody', { phone: SUPPORT.phone, officer: SUPPORT.officer, email: SUPPORT.email })}</Notice>
=======
      <Card index={1}><Body>{t('subsidisedPickupOnly')}</Body></Card>
      <Card index={1}><Body>{t('ureaAvailabilityOnly')}</Body></Card>
      <Notice tone={hasSupportContact() ? 'ok' : 'info'}>{supportCopy(lang, SUPPORT)}</Notice>
>>>>>>> pr/632
    </Screen>
  );
}
