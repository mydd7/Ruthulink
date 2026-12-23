import React, { useState } from 'react';
import { Linking } from 'react-native';
import { Screen, AppHeader, Card, Body, PrimaryButton, SecondaryButton, Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { SUPPORT } from '@rythulink/api';
import { useGoBack } from '../src/useGoBack';
import { openSupportLink } from '../src/supportLink';

export default function Support() {
  const { t } = useT();
  const goBack = useGoBack('/profile');
  const [failed, setFailed] = useState(false);
  const open = async (url: string) => {
    setFailed(false);
    if (!(await openSupportLink(url, (u) => Linking.openURL(u)))) setFailed(true);
  };
  return (
    <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={goBack} />}>
      <AppHeader title={t('support')} />
      <Card index={1}><Body>{t('supportBody', { phone: SUPPORT.phone, officer: SUPPORT.officer, email: SUPPORT.email })}</Body></Card>
      {failed ? <Notice tone="warn" icon="alert-circle-outline">{t('errorGeneric')}</Notice> : null}
      <SecondaryButton label={`${t('call')} ${SUPPORT.phone}`} icon="phone-outline"
        onPress={() => { void open(`tel:${SUPPORT.phone}`); }} />
      <SecondaryButton label={SUPPORT.email} icon="email-outline"
        onPress={() => { void open(`mailto:${SUPPORT.email}`); }} />
    </Screen>
  );
}
