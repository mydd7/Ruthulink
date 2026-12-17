import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  AppHeader, Body, LanguagePicker, Notice, PrimaryButton, Screen,
  SecondaryButton, TextField, FadeInView, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  DEMO_MODE, isValidIndianPhone, useSession,
  loginWithPassword, registerWithPassword,
} from '@rythulink/api';
import { DEMO_PHONE, MY_DRIVER } from '../src/lib';

export default function Index() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    if (!isValidIndianPhone(phone)) { setError(t('invalidPhone')); return; }
    if (password.length < 6) { setError(t('passwordTooShort')); return; }
    if (mode === 'register' && !name.trim()) { setError(t('nameRequired')); return; }
    setBusy(true);
    try {
      const r = mode === 'register'
        ? await registerWithPassword(name.trim(), phone, password, 'driver')
        : await loginWithPassword(phone, password, 'driver');
      session.set({
        phone: r.user.phone ?? phone, email: r.user.email ?? '', role: 'driver', loggedIn: true,
        name: phone === DEMO_PHONE ? MY_DRIVER.name : (r.user.name || session.name),
      });
      // Known demo account goes straight home; a new account registers its profile first.
      router.replace(phone === DEMO_PHONE || mode === 'login' ? '/home' : '/register');
    } catch {
      setError(mode === 'register' ? t('registerFailed') : t('loginFailed'));
    } finally { setBusy(false); }
  };

  return (
    <Screen bottom={
      <PrimaryButton label={mode === 'register' ? t('createAccount') : t('login')}
        icon="login" disabled={busy} onPress={submit} />}>
      <AppHeader eyebrow={t('greeting')} title={t('appDelivery')} subtitle={t('deliveryHomeSub')} />
      <FadeInView index={1}><LanguagePicker /></FadeInView>
      {DEMO_MODE ? <Notice tone="ok" icon="flask-outline">{t('demoMode')}</Notice> : null}
      <FadeInView index={2}>
        {mode === 'register' ? (
          <TextField label={t('yourName')} icon="account-outline" value={name}
            onChangeText={setName} placeholder={t('namePlaceholder')}
            autoCapitalize="words" testID="name" />
        ) : null}
        <TextField label={t('phoneTitle')} icon="cellphone" value={phone}
          onChangeText={(v) => setPhone(v.replace(/[^0-9]/g, ''))}
          placeholder={t('phonePlaceholder')} keyboardType="phone-pad" maxLength={10}
          testID="phone" />
        <TextField label={t('passwordLabel')} icon="lock-outline" value={password}
          onChangeText={setPassword} placeholder={t('passwordPlaceholder')}
          secureTextEntry autoCapitalize="none" testID="password" />
        {error ? <Notice tone="warn" icon="alert-circle-outline">{error}</Notice> : null}
        <Body muted>{t('phoneHint')}</Body>
        <SecondaryButton
          label={mode === 'register' ? t('alreadyHaveAccount') : t('newHere')}
          icon="account-plus-outline"
          onPress={() => { setError(''); setMode(mode === 'register' ? 'login' : 'register'); }} />
      </FadeInView>
      <Banner index={3} icon="truck-delivery-outline" title={t('promoTitle')} subtitle={t('deliveryHomeSub')} />
    </Screen>
  );
}
