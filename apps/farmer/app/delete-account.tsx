import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Screen, AppHeader, Card, Body, PrimaryButton, SecondaryButton, Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { apiOrQueue, useSession, DEMO_MODE } from '@rythulink/api';

export default function DeleteAccount() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [done, setDone] = useState(false);
  const del = async () => {
    if (!DEMO_MODE) await apiOrQueue('/me/delete', {}).catch(() => undefined);
    session.logout(); setDone(true);
  };
  return (
    <Screen bottom={done
      ? <PrimaryButton label={t('continue')} icon="arrow-right" onPress={() => router.replace('/')} />
      : <PrimaryButton label={t('deleteConfirm')} icon="account-remove-outline" onPress={del} />}>
      <AppHeader title={t('deleteAccount')} />
      <Card index={1}><Body>{t('deleteAccountHint')}</Body></Card>
      {done ? <Notice tone="ok">{t('deleted')}</Notice> : (
        <SecondaryButton label={t('cancel')} icon="close" onPress={() => router.back()} />
      )}
    </Screen>
  );
}
