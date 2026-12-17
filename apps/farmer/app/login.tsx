import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import {
  Screen, AppHeader, PrimaryButton, SecondaryButton, TextField, LanguagePicker,
  Notice, Body, FadeInView, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  isValidIndianPhone, useSession, DEMO_MODE, googleConfigured,
  GOOGLE_WEB_CLIENT_ID, GOOGLE_IOS_CLIENT_ID, GOOGLE_ANDROID_CLIENT_ID,
  loginWithPassword, registerWithPassword, loginWithGoogle, type AuthResult,
} from '@rythulink/api';

WebBrowser.maybeCompleteAuthSession();

export default function Login() {
  const { t } = useT();
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const session = useSession();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [, googleResponse, promptGoogle] = Google.useIdTokenAuthRequest({
    webClientId: GOOGLE_WEB_CLIENT_ID || 'not-configured',
    iosClientId: GOOGLE_IOS_CLIENT_ID || undefined,
    androidClientId: GOOGLE_ANDROID_CLIENT_ID || undefined,
  });

  const finish = (r: AuthResult) => {
    session.set({
      phone: r.user.phone ?? '', email: r.user.email ?? '',
      name: r.user.name || session.name, role: 'farmer', loggedIn: true,
    });
    const dest = typeof next === 'string' && next.startsWith('/') ? next : '/home';
    if (!r.user.name && !session.name) {
      router.replace(`/setup?next=${encodeURIComponent(dest)}` as never);
    } else {
      router.replace(dest as never);
    }
  };

  useEffect(() => {
    if (googleResponse?.type === 'success') {
      const idToken = googleResponse.params.id_token;
      if (!idToken) { setError(t('googleFailed')); return; }
      setBusy(true);
      loginWithGoogle(idToken, 'farmer')
        .then(finish)
        .catch(() => setError(t('googleFailed')))
        .finally(() => setBusy(false));
    } else if (googleResponse?.type === 'error') {
      setError(t('googleFailed'));
    }
  }, [googleResponse]);

  const submit = async () => {
    setError('');
    if (!isValidIndianPhone(phone)) { setError(t('invalidPhone')); return; }
    if (password.length < 6) { setError(t('passwordTooShort')); return; }
    if (mode === 'register' && !name.trim()) { setError(t('nameRequired')); return; }
    setBusy(true);
    try {
      const r = mode === 'register'
        ? await registerWithPassword(name.trim(), phone, password, 'farmer')
        : await loginWithPassword(phone, password, 'farmer');
      finish(r);
    } catch {
      setError(mode === 'register' ? t('registerFailed') : t('loginFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen bottom={
      <PrimaryButton
        label={mode === 'register' ? t('createAccount') : t('login')}
        icon="login" disabled={busy} onPress={submit} />}>
      <AppHeader eyebrow={t('greeting')} title={t('appFarmer')}
        subtitle={next === '/checkout' ? t('loginReasonCheckout') : t('tagline')} />
      <FadeInView index={1}><LanguagePicker /></FadeInView>
      <FadeInView index={2}>
        <SecondaryButton label={t('continueWithGoogle')} icon="google"
          disabled={!googleConfigured || busy}
          onPress={() => { setError(''); void promptGoogle(); }} />
        {!googleConfigured ? (
          <Notice tone="info" icon="information-outline">{t('googleNotConfigured')}</Notice>
        ) : null}
        <Body muted>{t('orUseMobile')}</Body>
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
        {DEMO_MODE ? <Notice tone="ok" icon="flask-outline">{t('demoMode')}</Notice> : null}
        <SecondaryButton
          label={mode === 'register' ? t('alreadyHaveAccount') : t('newHere')}
          icon="account-plus-outline"
          onPress={() => { setError(''); setMode(mode === 'register' ? 'login' : 'register'); }} />
      </FadeInView>
      <Banner index={3} icon="sprout" title={t('promoTitle')} subtitle={t('promoSub')} />
      <SecondaryButton label={t('browseAsGuest')} icon="arrow-left"
        onPress={() => router.replace('/home')} />
    </Screen>
  );
}
