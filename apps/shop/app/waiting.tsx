import React from 'react';
import { useRouter } from 'expo-router';
import {
  AppHeader, Body, Notice, PrimaryButton, Screen, SkeletonCard, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE } from '@rythulink/api';

export default function Waiting() {
  const { t } = useT();
  const router = useRouter();
  return (
    <Screen bottom={<PrimaryButton label={t('continue')} icon="arrow-right" onPress={() => router.replace('/home')} />}>
      <AppHeader eyebrow={t('welcome')} title={t('waitingApproval')} subtitle={t('promoSub')} />
      <Banner index={1} icon="card-account-details-outline" title={t('waitingApproval')} subtitle={t('waitingApprovalHint')} />
      <Notice tone="info" icon="shield-check-outline">{t('waitingApprovalHint')}</Notice>
      <SkeletonCard />
      {DEMO_MODE ? <Body muted>{t('demoMode')}</Body> : null}
    </Screen>
  );
}
