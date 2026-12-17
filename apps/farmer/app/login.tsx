import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Screen, AppHeader, PrimaryButton, SecondaryButton, TextField, LanguagePicker,
  Notice, Body, FadeInView, OtpInput, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { isValidIndianPhone, MOCK_OTP, useSession, DEMO_MODE } from '@rythulink/api';

const schema = z.object({ phone: z.string().refine(isValidIndianPhone) });

export default function Index() {
  const { t } = useT();
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const session = useSession();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const { control, handleSubmit, getValues, formState } = useForm({ resolver: zodResolver(schema), defaultValues: { phone: '' } });

  const sendOtp = () => setStep('otp');
  const verify = () => {
    if (otp !== MOCK_OTP && DEMO_MODE) { setOtpError(t('wrongOtp')); return; }
    session.set({ phone: getValues('phone') || '9000000020', role: 'farmer', loggedIn: true });
    const dest = typeof next === 'string' && next.startsWith('/') ? next : '/home';
    if (!session.name) router.replace(`/setup?next=${encodeURIComponent(dest)}` as never);
    else router.replace(dest as never);
  };

  return (
    <Screen bottom={step === 'phone'
      ? <PrimaryButton label={t('sendOtp')} icon="message-text-outline" onPress={handleSubmit(sendOtp)} />
      : <PrimaryButton label={t('verify')} icon="check-circle-outline" onPress={verify} />}>
      <AppHeader eyebrow={t('greeting')} title={t('appFarmer')} subtitle={next === '/checkout' ? t('loginReasonCheckout') : t('tagline')} />
      <FadeInView index={1}><LanguagePicker /></FadeInView>
      {step === 'phone' ? (
        <FadeInView index={2}>
          <Controller control={control} name="phone" render={({ field }) => (
            <TextField label={t('phoneTitle')} icon="cellphone" value={field.value} onChangeText={field.onChange}
              placeholder={t('phonePlaceholder')} keyboardType="phone-pad" maxLength={10} testID="phone"
              error={formState.errors.phone ? t('invalidPhone') : undefined} />
          )} />
          <Body muted>{t('phoneHint')}</Body>
          <SecondaryButton label={`${t('demoMode')}: 9000000020`} icon="play-circle-outline"
            onPress={() => { setStep('otp'); }} />
        </FadeInView>
      ) : (
        <FadeInView index={2}>
          <Body>{t('otpHint', { phone: getValues('phone') || '9000000020' })}</Body>
          <OtpInput label={t('otpTitle')} value={otp} onChangeText={setOtp}
            testID="otp" error={otpError || undefined} />
          {DEMO_MODE ? <Notice tone="ok" icon="flask-outline">{t('mockOtpNote', { code: MOCK_OTP })}</Notice> : null}
          <SecondaryButton label={t('back')} icon="arrow-left" onPress={() => setStep('phone')} />
        </FadeInView>
      )}
      <Banner index={3} icon="sprout" title={t('promoTitle')} subtitle={t('promoSub')} />
      <SecondaryButton label={t('browseAsGuest')} icon="arrow-left"
        onPress={() => router.replace('/home')} />
    </Screen>
  );
}
