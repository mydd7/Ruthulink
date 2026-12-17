import React, { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  AppHeader, Body, LanguagePicker, Notice, PrimaryButton, Screen,
  SecondaryButton, TextField, FadeInView, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  ApiError, DEMO_MODE, fetchMyDriver, isNetworkError, isValidIndianPhone,
  normaliseIndianPhone, useSession,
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
  const busyRef = useRef(false);

  const submit = async () => {
    if (busyRef.current) return; // double-tap guard
    setError('');
    const normalised = normaliseIndianPhone(phone);
    if (!isValidIndianPhone(normalised)) { setError(t('invalidPhone')); return; }
    if (password.length < 6) { setError(t('passwordTooShort')); return; }
    if (mode === 'register' && !name.trim()) { setError(t('nameRequired')); return; }
    busyRef.current = true;
    setBusy(true);
    try {
      const r = mode === 'register'
        ? await registerWithPassword(name.trim(), normalised, password, 'driver')
        : await loginWithPassword(normalised, password, 'driver');
      session.set({
        phone: r.user.phone ?? normalised, email: r.user.email ?? '', role: 'driver', loggedIn: true,
        name: DEMO_MODE && normalised === DEMO_PHONE ? MY_DRIVER.name : (r.user.name || session.name),
      });
      if (DEMO_MODE) {
        router.replace(normalised === DEMO_PHONE || mode === 'login' ? '/home' : '/register');
        return;
      }
      if (mode === 'register') { router.replace('/register'); return; }
      // Existing account: route by driver profile status instead of
      // dropping a pending/unregistered user into a home screen with no data.
      try {
        const profile = await fetchMyDriver();
        router.replace(profile.approved ? '/home' : '/waiting');
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) router.replace('/register');
        else router.replace('/home'); // transient failure: home shows retry
      }
    } catch (e) {
      if (isNetworkError(e) || (e instanceof ApiError && e.status >= 500)) {
        setError(t('networkError'));
      } else {
        setError(mode === 'register' ? t('registerFailed') : t('loginFailed'));
      }
    } finally { busyRef.current = false; setBusy(false); }
  };

  return (
    <Screen bottom={
      <PrimaryButton label={busy ? t('loading') : mode === 'register' ? t('createAccount') : t('login')}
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
          onChangeText={(v) => setPhone(v.replace(/[^0-9+]/g, '').slice(0, 13))}
          placeholder={t('phonePlaceholder')} keyboardType="phone-pad" maxLength={13}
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
