// Continue with Google (#265). Renders the expo-auth-session hook only when
// this platform has a client ID and we are not in Expo Go: the hook throws
// while rendering when the platform's client ID is missing, which crashed
// the farmer login on Android. Otherwise a disabled button + plain note.
import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useT } from '@rythulink/i18n';
import { Body, Notice, SecondaryButton, Caption } from './index';
import { googleAvailability, googleClientIds, type GoogleAvailability, type GoogleClientIds } from './googleConfig';

WebBrowser.maybeCompleteAuthSession();

declare const process: { env: Record<string, string | undefined> } | undefined;
// Static references so Expo inlines them at build time.
const ENV_IDS = typeof process !== 'undefined' ? {
  web: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
} : {};

export function useGoogleConfig(): { ids: GoogleClientIds; availability: GoogleAvailability } {
  const ids = googleClientIds(Constants.expoConfig?.extra, ENV_IDS);
  const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  return { ids, availability: googleAvailability(Platform.OS, ids, isExpoGo) };
}

interface ButtonProps {
  label?: string; disabled?: boolean;
  onIdToken: (idToken: string) => void; onError: () => void;
}

function ReadyGoogleButton({ ids, label, disabled, onIdToken, onError }: ButtonProps & { ids: GoogleClientIds; label: string }) {
  const [, response, prompt] = Google.useIdTokenAuthRequest({
    webClientId: ids.web || undefined,
    iosClientId: ids.ios || undefined,
    androidClientId: ids.android || undefined,
    selectAccount: true,
  });
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (response?.type === 'success') {
      const token = response.params.id_token || response.authentication?.idToken;
      if (!token) { onError(); return; }
      if (handled.current === token) return; // handle each response once
      handled.current = token;
      onIdToken(token);
    } else if (response?.type === 'error') {
      onError();
    }
    // One-shot handler per response; callbacks are recreated each render.
  }, [response]);
  return (
    <SecondaryButton label={label} icon="google" disabled={disabled}
      onPress={() => { prompt().catch(() => onError()); }} />
  );
}

/** Note shown instead of a working button; null when Google is ready. */
export function GoogleUnavailableNote({ availability }: { availability: GoogleAvailability }) {
  const { t } = useT();
  if (availability === 'ready') return null;
  return (
    <Notice tone="info" icon="information-outline">
      {availability === 'expoGo' ? t('googleNeedsInstalledApp') : t('googleNotConfigured')}
    </Notice>
  );
}

/** Sign-in screen button. `hint` adds the "already have a mobile account?"
 *  line so existing users link instead of making a second account. */
export function GoogleSignInButton({ label, disabled, onIdToken, onError, hint = true }: ButtonProps & { hint?: boolean }) {
  const { t } = useT();
  const { ids, availability } = useGoogleConfig();
  const text = label ?? t('continueWithGoogle');
  return (
    <>
      {availability === 'ready'
        ? <ReadyGoogleButton ids={ids} label={text} disabled={disabled} onIdToken={onIdToken} onError={onError} />
        : <SecondaryButton label={text} icon="google" disabled />}
      <GoogleUnavailableNote availability={availability} />
      {availability === 'ready' && hint ? <Caption>{t('googleExistingHint')}</Caption> : null}
    </>
  );
}

/** Profile section: link / unlink Google on the signed-in account. Wire it
 *  to useGoogleLink() from @rythulink/api. */
export function GoogleAccountSection({ linked, canUnlink, busy, error, notice, onIdToken, onUnlink, onError }: {
  linked: boolean | null; canUnlink: boolean; busy: boolean;
  error: string; notice: string;
  onIdToken: (idToken: string) => void; onUnlink: () => void; onError: () => void;
}) {
  const { t } = useT();
  if (linked === null && !error) return null; // still loading /me
  return (
    <>
      {linked ? <Body muted>{t('googleLinked')}</Body> : null}
      {linked === false ? (
        <GoogleSignInButton label={t('linkGoogle')} disabled={busy} hint={false}
          onIdToken={onIdToken} onError={onError} />
      ) : null}
      {linked && canUnlink ? (
        <SecondaryButton label={t('unlinkGoogle')} icon="link-variant-off" disabled={busy} onPress={onUnlink} />
      ) : null}
      {notice ? <Notice tone="ok">{notice}</Notice> : null}
      {error ? <Notice tone="warn">{error}</Notice> : null}
    </>
  );
}
