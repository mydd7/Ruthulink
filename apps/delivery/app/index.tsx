import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AppHeader, Body, LanguagePicker, Notice, PrimaryButton, Screen,
  SecondaryButton, TextField, FadeInView, OtpInput, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, isValidIndianPhone, MOCK_OTP, useSession } from '@rythulink/api';
import { DEMO_PHONE, MY_DRIVER, syncAction } from '../src/lib';

const schema = z.object({ phone: z.string().refine(isValidIndianPhone) });

export default function Index() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const { control, handleSubmit, getValues, setValue, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { phone: '' },
  });

  const verify = () => {
    if (DEMO_MODE && otp !== MOCK_OTP) { setOtpError(t('wrongOtp')); return; }
    const phone = getValues('phone') || DEMO_PHONE;
    void syncAction('/auth/otp/verify', 'POST', { phone, code: otp, role: 'driver' });
    session.set({
      phone,
      role: 'driver',
      loggedIn: true,
      name: phone === DEMO_PHONE ? MY_DRIVER.name : session.name,
    });
    // Known demo driver goes straight home; a new number registers first.
    router.replace(phone === DEMO_PHONE ? '/home' : '/register');
  };

  return (
    <Screen bottom={step === 'phone'
      ? <PrimaryButton label={t('sendOtp')} icon="message-text-outline" onPress={handleSubmit(() => setStep('otp'))} />
      : <PrimaryButton label={t('verify')} icon="check-circle-outline" onPress={verify} />}>
      <AppHeader eyebrow={t('greeting')} title={t('appDelivery')} subtitle={t('deliveryHomeSub')} />
      <FadeInView index={1}><LanguagePicker /></FadeInView>
      {DEMO_MODE ? <Notice tone="ok" icon="flask-outline">{t('demoMode')}</Notice> : null}
      {step === 'phone' ? (
        <FadeInView index={2}>
          <Controller control={control} name="phone" render={({ field }) => (
            <TextField
              label={t('phoneTitle')} icon="cellphone"
              value={field.value}
              onChangeText={field.onChange}
              placeholder={t('phonePlaceholder')}
              keyboardType="phone-pad"
              maxLength={10}
              testID="phone"
              error={formState.errors.phone ? t('invalidPhone') : undefined}
            />
          )} />
          <Body muted>{t('phoneHint')}</Body>
          <SecondaryButton
            label={`${t('demoMode')}: ${DEMO_PHONE}`} icon="play-circle-outline"
            onPress={() => { setValue('phone', DEMO_PHONE); setStep('otp'); }}
          />
        </FadeInView>
      ) : (
        <FadeInView index={2}>
          <Body>{t('otpHint', { phone: getValues('phone') || DEMO_PHONE })}</Body>
          <OtpInput label={t('otpTitle')} value={otp} onChangeText={setOtp}
            testID="otp" error={otpError || undefined} />
          {DEMO_MODE || __DEV__ ? (
            <Notice tone="ok" icon="flask-outline">{t('mockOtpNote', { code: MOCK_OTP })}</Notice>
          ) : null}
          <SecondaryButton label={t('back')} icon="arrow-left" onPress={() => setStep('phone')} />
        </FadeInView>
      )}
      <Banner index={3} icon="truck-delivery-outline" title={t('promoTitle')} subtitle={t('deliveryHomeSub')} />
    </Screen>
  );
}
