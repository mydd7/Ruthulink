import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import Constants from 'expo-constants';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  AppHeader, Body, Notice, OfflineBanner, PrimaryButton, SecondaryButton, Screen, ThemeProvider,
  TabBar, ToastHost, showToast, useAppFonts, tokens,
} from '@rythulink/ui';
import { translate, useT } from '@rythulink/i18n';
import {
  api, ApiError, DEMO_MODE, flushQueue, onQueuedActionRejected, openStoreListing, registerOnUnauthorized,
  updateRequired, useSession,
} from '@rythulink/api';
import { resetSeenOffers, setupForegroundAlerts } from '../src/alerts';
import { queuedRejectionMessage } from '../src/lib';
import { offerBadgeCount } from '../src/offer-badge';
import { isLogoutTransition, useDelivery } from '../src/store';
import { initAppPersistence } from '../src/persist';
SplashScreen.preventAutoHideAsync().catch(() => undefined);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => count < 1
        && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});
const TAB_ROUTES = ['/home', '/trips', '/history', '/profile'];

/**
 * On any logout (Profile, Waiting, delete-account, 401) clear the query
 * cache, the delivery store and seen-offer state, so the next driver on a
 * shared phone never sees the previous driver's trips, earnings, profile
 * or trip progress (#549). Before, only the 401 path cleared the cache and
 * Profile cleared only orders.
 */
function LogoutWatcher() {
  const loggedIn = useSession((s) => s.loggedIn);
  const wasLoggedIn = useRef(loggedIn);
  useEffect(() => {
    if (isLogoutTransition(wasLoggedIn.current, loggedIn)) {
      queryClient.clear();
      useDelivery.getState().reset();
      resetSeenOffers();
    }
    wasLoggedIn.current = loggedIn;
  }, [loggedIn]);
  return null;
}

function AppTabs() {
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();
  // #567: no badge while offline — stored offers are not actionable then.
  const offerCount = useDelivery((s) => offerBadgeCount(s.orders, s.isOnline));
  if (!TAB_ROUTES.includes(pathname)) return null;
  return (
    <TabBar
      active={pathname}
      onPress={(key) => { if (key !== pathname) router.replace(key as never); }}
      tabs={[
        { key: '/home', label: t('home'), icon: 'home-outline' },
        { key: '/trips', label: t('trips'), icon: 'truck-delivery-outline', badge: offerCount },
        { key: '/history', label: t('earnings'), icon: 'cash-multiple' },
        { key: '/profile', label: t('profile'), icon: 'account-outline' },
      ]}
    />
  );
}

function ForcedUpdateGate({ children }: { children: React.ReactNode }) {
  const { t, lang } = useT();
  const router = useRouter();
  const [blocked, setBlocked] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);

  useEffect(() => { setupForegroundAlerts(); }, []);
  // An action saved offline that the server later refuses (wrong handover
  // code, trip taken meanwhile) used to vanish silently. Now the driver is
  // told, and queued actions are retried every 20s, not only at launch.
  useEffect(() => {
    if (DEMO_MODE) return undefined;
    const off = onQueuedActionRejected((r) => {
      setRejected((list) => [...list, queuedRejectionMessage(r, t)].slice(-3));
      // Let the trip leave "waiting to sync" so the driver can try again.
      const m = /^\/orders\/([^/]+)\/deliver$/.exec(r.action.path);
      if (m) useDelivery.getState().setProgress(m[1]!, { pendingDelivery: false });
    });
    const timer = setInterval(() => { void flushQueue().catch(() => undefined); }, 20_000);
    return () => { off(); clearInterval(timer); };
  }, [t]);

  // Expired/invalid session (401 on a token-bearing request, issue #25):
  // log out cleanly, tell the user, and route to the sign-in screen (index)
  // instead of leaving every screen erroring while half logged in.
  useEffect(() => {
    registerOnUnauthorized(() => {
      const wasLoggedIn = useSession.getState().loggedIn;
      useSession.getState().logout(); // also clears the bearer token
      queryClient.clear(); // drop cached private data (orders/profile)
      showToast(translate(lang, 'sessionExpired'), 'account-alert-outline');
      if (wasLoggedIn) {
        try { router.replace('/' as never); } catch { /* nav not ready yet */ }
      }
    });
    return () => registerOnUnauthorized(null);
  }, [lang, router]);
  const [checking, setChecking] = useState(false);
  // Re-checkable so "Try again" can unblock after an update / server fix
  // without killing the app. A failed check never blocks (offline-safe).
  const checkVersion = useCallback(() => {
    if (DEMO_MODE) return;
    setChecking(true);
    api<{ min_version: string }>('/app/version')
      .then((v) => setBlocked(updateRequired(v.min_version, Constants.expoConfig?.version)))
      .catch(() => undefined)
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    initAppPersistence().then(() => flushQueue()).catch(() => undefined);
    try {
      const g = globalThis as {
        navigator?: { onLine?: boolean };
        addEventListener?: (type: string, fn: () => void) => void;
        removeEventListener?: (type: string, fn: () => void) => void;
      };
      const update = () => setOffline(g.navigator?.onLine === false);
      update();
      const flush = () => { void flushQueue().catch(() => undefined); };
      g.addEventListener?.('online', update);
      g.addEventListener?.('online', flush);
      g.addEventListener?.('offline', update);
      checkVersion();
      return () => {
        g.removeEventListener?.('online', update);
        g.removeEventListener?.('online', flush);
        g.removeEventListener?.('offline', update);
      };
    } catch {
      return undefined;
    }
  }, [checkVersion]);

  if (blocked) {
    return (
      <Screen bottom={(
        <View style={{ gap: 10 }}>
          <PrimaryButton label={t('updateNow')} icon="download-outline"
            onPress={() => {
              setUpdateFailed(false);
              void openStoreListing('in.rythulink.delivery', Platform.OS, (url) => Linking.openURL(url))
                .then((ok) => { if (!ok) setUpdateFailed(true); });
            }} />
          <SecondaryButton label={t('retry')} icon="refresh" disabled={checking} onPress={checkVersion} />
        </View>
      )}>
        <AppHeader title={t('appDelivery')} />
        <Body>{t('updateRequired')}</Body>
        {updateFailed ? <Notice tone="warn" icon="alert-circle-outline">{t('errorGeneric')}</Notice> : null}
      </Screen>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      <View style={{ paddingHorizontal: 14, paddingTop: offline ? 10 : 0 }}>
        <OfflineBanner offline={offline} />
        {rejected.map((msg, i) => (
          <Notice key={`${i}-${msg}`} tone="warn" icon="alert-circle-outline">{msg}</Notice>
        ))}
        {rejected.length > 0 ? (
          <PrimaryButton label={t('continue')} icon="check" onPress={() => setRejected([])} />
        ) : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
      <AppTabs />
      <ToastHost />
    </View>
  );
}

export default function Layout() {
  const { ready } = useAppFonts();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: tokens.bg }} />;
  return (
    <SafeAreaProvider>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider accent="delivery">
        <StatusBar style="dark" />
        <LogoutWatcher />
        <ForcedUpdateGate>
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 260 }} />
        </ForcedUpdateGate>
      </ThemeProvider>
    </QueryClientProvider>
    </SafeAreaProvider>
  );
}
