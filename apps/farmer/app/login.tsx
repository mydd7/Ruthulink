import React, { useRef, useState } from 'react';
import { Linking } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Screen, AppHeader, PrimaryButton, SecondaryButton, TextField, LanguagePicker,
  Notice, Body, FadeInView, PromoCarousel, GoogleSignInButton,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  ApiError, isNetworkError, isValidIndianPhone, normaliseIndianPhone,
  useSession, DEMO_MODE, googleErrorKey,
  loginWithPassword, registerWithPassword, loginWithGoogle, type AuthResult,
  resetPasswordWithCode, isValidResetCode, SUPPORT,
} from '@rythulink/api';
import { loginVillageId } from '../src/villageId';
import { openSupportLink } from '../src/supportLink';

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
  const [callFailed, setCallFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // #675: a reset-mode Call tap with no dialer handler must not fail
  // silently — reuse the Support screen helper + errorGeneric notice.
  const callSupport = async (phone: string) => {
    setCallFailed(false);
    if (!(await openSupportLink(`tel:${phone}`, (u) => Linking.openURL(u)))) setCallFailed(true);
  };

  const busyRef = useRef(false);
  const finish = (r: AuthResult) => {
    session.set({
      phone: r.user.phone ?? '', email: r.user.email ?? '',
      contactPhone: r.user.contact_phone ?? r.user.contactPhone ?? '',
      name: r.user.name || session.name, role: 'farmer', loggedIn: true,
      // A guest location pick wins over the account village (#420).
      villageId: loginVillageId(session, r.user.village_id ?? r.user.villageId),
    });
    // Internal paths only (reject protocol-relative '//evil' style values).
    const dest = typeof next === 'string' && /^\/(?!\/)/.test(next) ? next : '/home';
    if (!r.user.name && !session.name) {
      router.replace(`/setup?next=${encodeURIComponent(dest)}` as never);
    } else {
      router.replace(dest as never);
    }
  };

  const signInWithGoogle = (idToken: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setError(''); setBusy(true);
    loginWithGoogle(idToken, 'farmer')
      .then(finish)
      .catch((e) => setError(t(googleErrorKey(e))))
      .finally(() => { busyRef.current = false; setBusy(false); });
  };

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
      else if (mode === 'reset' && e instanceof ApiError) setError(e.status === 429 ? t('tooManyTries') : t(SUPPORT.phone?.trim() ? 'resetCodeInvalid' : 'resetCodeInvalidUnavailable'));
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
        <GoogleSignInButton disabled={busy} onIdToken={signInWithGoogle}
          onError={() => setError(t('googleFailed'))} />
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
            {/* #628: no fake support number — call action only once a real
                phone is configured in SUPPORT (#4); honest copy until then. */}
            <Notice tone="info" icon="lock-reset">{t(SUPPORT.phone?.trim() ? 'resetHelp' : 'resetHelpUnavailable')}</Notice>
            {SUPPORT.phone?.trim() ? (
              <SecondaryButton label={`${t('call')} ${SUPPORT.phone.trim()}`} icon="phone-outline"
                onPress={() => { void callSupport(SUPPORT.phone!.trim()); }} />
            ) : null}
            {callFailed ? <Notice tone="warn" icon="alert-circle-outline">{t('errorGeneric')}</Notice> : null}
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
          onPress={() => { setError(''); setCallFailed(false); setMode(mode === 'login' ? 'register' : 'login'); }} />
        {mode === 'login' ? (
          <SecondaryButton label={t('forgotPassword')} icon="lock-reset"
            onPress={() => { setError(''); setCallFailed(false); setPassword(''); setMode('reset'); }} />
        ) : null}
      </FadeInView>
      {/* Swipeable reassurance slides (#309): the old static banner looked
          tappable but did nothing. Existing EN/TE promo copy, no new strings. */}
      <PromoCarousel index={3} slides={[
        { icon: 'sprout', title: t('promoTitle'), subtitle: t('promoSub') },
        { icon: 'truck-delivery-outline', title: t('promo2Title'), subtitle: t('promo2Sub') },
        { icon: 'shield-check-outline', title: t('promo3Title'), subtitle: t('promo3Sub') },
      ]} />
      <SecondaryButton label={t('browseAsGuest')} icon="arrow-left"
        onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/home'); }} />
    </Screen>
  );
}
