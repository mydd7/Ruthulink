import React, { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import {
  Screen, AppHeader, PrimaryButton, SecondaryButton, TextField, LanguagePicker,
  Notice, Body, FadeInView, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  ApiError, isNetworkError, isValidIndianPhone, normaliseIndianPhone,
  useSession, DEMO_MODE, googleConfigured,
  GOOGLE_WEB_CLIENT_ID, GOOGLE_IOS_CLIENT_ID, GOOGLE_ANDROID_CLIENT_ID,
  loginWithPassword, registerWithPassword, loginWithGoogle, type AuthResult,
  resetPasswordWithCode, isValidResetCode, SUPPORT,
} from '@rythulink/api';

WebBrowser.maybeCompleteAuthSession();

export default function Login() {
  const { t } = useT();
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const session = useSession();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [code, setCode] = useState('');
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

  const busyRef = useRef(false);
  const googleHandledRef = useRef<string | null>(null);
  const finish = (r: AuthResult) => {
    session.set({
      phone: r.user.phone ?? '', email: r.user.email ?? '',
      contactPhone: r.user.contact_phone ?? r.user.contactPhone ?? '',
      name: r.user.name || session.name, role: 'farmer', loggedIn: true,
      villageId: r.user.village_id ?? r.user.villageId ?? session.villageId,
    });
    // Internal paths only (reject protocol-relative '//evil' style values).
    const dest = typeof next === 'string' && /^\/(?!\/)/.test(next) ? next : '/home';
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
      if (googleHandledRef.current === idToken) return; // handle once
      googleHandledRef.current = idToken;
      setBusy(true);
      loginWithGoogle(idToken, 'farmer')
        .then(finish)
        .catch((e) => setError(isNetworkError(e) ? t('networkError') : t('googleFailed')))
        .finally(() => setBusy(false));
    } else if (googleResponse?.type === 'error') {
      setError(t('googleFailed'));
    }
    // finish is stable enough for this one-shot response handler.
  }, [googleResponse]);

  const submit = async () => {
    if (busyRef.current) return; // double-tap guard
    setError('');
    const normalised = normaliseIndianPhone(phone);
    if (!isValidIndianPhone(normalised)) { setError(t('invalidPhone')); return; }
    if (password.length < 6) { setError(t('passwordTooShort')); return; }
    if (mode === 'register' && !name.trim()) { setError(t('nameRequired')); return; }
    if (mode === 'reset' && !isValidResetCode(code)) { setError(t('resetCodeFormat')); return; }
    busyRef.current = true;
    setBusy(true);
    try {
      const r = mode === 'register'
        ? await registerWithPassword(name.trim(), normalised, password, 'farmer')
        : mode === 'reset'
          ? await resetPasswordWithCode(normalised, code, password, 'farmer')
          : await loginWithPassword(normalised, password, 'farmer');
      finish(r);
    } catch (e) {
      // Cold-start/network failure is not "wrong password".
      if (isNetworkError(e)) setError(t('networkError'));
      else if (e instanceof ApiError && e.status >= 500) setError(t('networkError'));
      else if (mode === 'reset' && e instanceof ApiError) setError(e.status === 429 ? t('tooManyTries') : t('resetCodeInvalid'));
      else setError(mode === 'register' ? t('registerFailed') : t('loginFailed'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <Screen bottom={
      <PrimaryButton
        label={busy ? t('loading') : mode === 'register' ? t('createAccount') : mode === 'reset' ? t('resetSubmit') : t('login')}
        icon="login" disabled={busy} onPress={submit} />}>
      <AppHeader eyebrow={t('greeting')} title={t('appFarmer')}
        subtitle={next === '/checkout' ? t('loginReasonCheckout') : t('tagline')} />
      <FadeInView index={1}><LanguagePicker /></FadeInView>
      <FadeInView index={2}>
        <SecondaryButton label={t('continueWithGoogle')} icon="google"
          disabled={!googleConfigured || busy}
          onPress={() => {
            setError('');
            promptGoogle().catch(() => setError(t('googleFailed')));
          }} />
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
          onChangeText={(v) => setPhone(v.replace(/[^0-9+]/g, '').slice(0, 13))}
          placeholder={t('phonePlaceholder')} keyboardType="phone-pad" maxLength={13}
          testID="phone" />
        {mode === 'reset' ? (
          <>
            <Notice tone="info" icon="lock-reset">{t('resetHelp')}</Notice>
            <SecondaryButton label={`${t('call')} ${SUPPORT.phone}`} icon="phone-outline"
              onPress={() => { Linking.openURL(`tel:${SUPPORT.phone}`).catch(() => undefined); }} />
            <TextField label={t('resetCodeLabel')} icon="numeric" value={code}
              onChangeText={(v) => setCode(v.replace(/[^0-9 ]/g, '').slice(0, 10))}
              placeholder={t('resetCodePlaceholder')} keyboardType="numeric" maxLength={10}
              testID="reset-code" />
          </>
        ) : null}
        <TextField label={mode === 'reset' ? t('newPasswordLabel') : t('passwordLabel')} icon="lock-outline" value={password}
          onChangeText={setPassword} placeholder={t('passwordPlaceholder')}
          secureTextEntry autoCapitalize="none" testID="password" />
        {error ? <Notice tone="warn" icon="alert-circle-outline">{error}</Notice> : null}
        {DEMO_MODE ? <Notice tone="ok" icon="flask-outline">{t('demoMode')}</Notice> : null}
        <SecondaryButton
          label={mode === 'register' ? t('alreadyHaveAccount') : mode === 'reset' ? t('backToLogin') : t('newHere')}
          icon={mode === 'login' ? 'account-plus-outline' : 'arrow-left'}
          onPress={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login'); }} />
        {mode === 'login' ? (
          <SecondaryButton label={t('forgotPassword')} icon="lock-reset"
            onPress={() => { setError(''); setPassword(''); setMode('reset'); }} />
        ) : null}
      </FadeInView>
      <Banner index={3} icon="sprout" title={t('promoTitle')} subtitle={t('promoSub')} />
      <SecondaryButton label={t('browseAsGuest')} icon="arrow-left"
        onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/home'); }} />
    </Screen>
  );
}
