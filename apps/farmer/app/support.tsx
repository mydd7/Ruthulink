import React, { useState } from 'react';
import { Linking } from 'react-native';
<<<<<<< HEAD
import { Screen, AppHeader, Card, Body, PrimaryButton, SecondaryButton, Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
=======
import { Screen, AppHeader, Card, Body, PrimaryButton, SecondaryButton } from '@rythulink/ui';
import { supportCopy, useT } from '@rythulink/i18n';
>>>>>>> pr/632
import { SUPPORT } from '@rythulink/api';
import { useGoBack } from '../src/useGoBack';
import { openSupportLink } from '../src/supportLink';

export default function Support() {
  const { t, lang } = useT();
  const goBack = useGoBack('/profile');
<<<<<<< HEAD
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
=======
  const open = (url: string) => { Linking.openURL(url).catch(() => undefined); };
  // #628: no fake contact — actions render only for configured channels
  // (real values land in SUPPORT under #4); copy says "being set up" until then.
  const phone = SUPPORT.phone?.trim() || null;
  const email = SUPPORT.email?.trim() || null;
  return (
    <Screen bottom={<PrimaryButton label={t('back')} icon="arrow-left" onPress={goBack} />}>
      <AppHeader title={t('support')} />
      <Card index={1}><Body>{supportCopy(lang, SUPPORT)}</Body></Card>
      {phone ? (
        <SecondaryButton label={`${t('call')} ${phone}`} icon="phone-outline"
          onPress={() => open(`tel:${phone}`)} />
      ) : null}
      {email ? (
        <SecondaryButton label={email} icon="email-outline"
          onPress={() => open(`mailto:${email}`)} />
      ) : null}
>>>>>>> pr/632
    </Screen>
  );
}
