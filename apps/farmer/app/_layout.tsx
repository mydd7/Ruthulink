import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import Constants from 'expo-constants';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  ThemeProvider, Screen, AppHeader, Body, OfflineBanner, PrimaryButton, SecondaryButton, TabBar, ToastHost, showToast,
  useAppFonts, tokens,
} from '@rythulink/ui';
import { translate, useT } from '@rythulink/i18n';
import { api, ApiError, DEMO_MODE, flushQueue, openStoreListing, registerOnUnauthorized, updateRequired, useSession } from '@rythulink/api';
import { useFarmer } from '../src/store';
import { initAppPersistence } from '../src/persist';
import { clearPrivateFarmerDataOnLogout } from '../src/logoutCache';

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
const TAB_ROUTES = ['/home', '/orders', '/cart', '/profile'];

/**
 * On any logout (manual, account deletion, 401) drop the previous
 * farmer's private queries + orders, so the next login on a shared
 * phone never sees them (#432; shop app has the same watcher). The
 * guest cart and public catalogue/directory cache are kept.
 */
function FarmerWatcher() {
  const queryClient = useQueryClient();
  const loggedIn = useSession((s) => s.loggedIn);
  const wasLoggedIn = useRef(loggedIn);
  useEffect(() => {
    clearPrivateFarmerDataOnLogout(
      wasLoggedIn.current, loggedIn, queryClient,
      (orders) => useFarmer.getState().setOrders(orders),
    );
    wasLoggedIn.current = loggedIn;
  }, [loggedIn, queryClient]);
  return null;
}

function FarmerTabs() {
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const cartCount = useFarmer((s) => s.cart.reduce((n, l) => n + l.qty, 0));
  if (!TAB_ROUTES.includes(pathname)) return null;
  return (
    <TabBar
      active={pathname}
      onPress={(key) => { if (key !== pathname) router.replace(key as never); }}
      tabs={[
        { key: '/home', label: t('home'), icon: 'home-outline' },
        { key: '/orders', label: t('orders'), icon: 'receipt-text-outline' },
        { key: '/cart', label: t('cart'), icon: 'cart-outline', badge: cartCount },
        { key: '/profile', label: t('profile'), icon: 'account-outline' },
      ]}
    />
  );
}

function ForcedUpdateGate({ children }: { children: React.ReactNode }) {
  const { t, lang } = useT();
  const router = useRouter();
  const [blocked, setBlocked] = useState(false);
  const [offline, setOffline] = useState(false);
  // Expired/invalid session (401 on a token-bearing request, issue #25):
  // log out cleanly, tell the user, and route to the login screen
  // (guest browsing and the cart are kept)
  // instead of leaving every screen erroring while half logged in.
  useEffect(() => {
    registerOnUnauthorized(() => {
      const wasLoggedIn = useSession.getState().loggedIn;
      useSession.getState().logout(); // also clears the bearer token
      queryClient.clear(); // drop cached private data (orders/profile)
      showToast(translate(lang, 'sessionExpired'), 'account-alert-outline');
      if (wasLoggedIn) {
        try { router.replace('/login' as never); } catch { /* nav not ready yet */ }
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
    try {
      const g = globalThis as {
        navigator?: { onLine?: boolean };
        addEventListener?: (type: string, fn: () => void) => void;
        removeEventListener?: (type: string, fn: () => void) => void;
      };
      const update = () => setOffline(g.navigator?.onLine === false);
      update();
      g.addEventListener?.('online', update);
      g.addEventListener?.('offline', update);
      return () => {
        g.removeEventListener?.('online', update);
        g.removeEventListener?.('offline', update);
      };
    } catch { return undefined; }
  }, []);
  useEffect(() => {
    // Restore session/cart/language, then retry queued offline actions.
    initAppPersistence().then(() => flushQueue()).catch(() => undefined);
    checkVersion();
  }, [checkVersion]);
  if (blocked) {
    return (
      <Screen bottom={(
        <View style={{ gap: 10 }}>
          <PrimaryButton label={t('updateNow')} icon="download-outline"
            onPress={() => { void openStoreListing('in.rythulink.farmer', Platform.OS, (url) => Linking.openURL(url)); }} />
          <SecondaryButton label={t('retry')} icon="refresh" disabled={checking} onPress={checkVersion} />
        </View>
      )}>
        <AppHeader title={t('appFarmer')} />
        <Body>{t('updateRequired')}</Body>
      </Screen>
    );
  }
  return (
    <>
      <View style={{ paddingHorizontal: 14, paddingTop: offline ? 10 : 0, backgroundColor: tokens.bg }}>
        <OfflineBanner offline={offline} />
      </View>
      {children}
    </>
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
      <FarmerWatcher />
      <ThemeProvider accent="farmer">
        <StatusBar style="dark" />
        <ForcedUpdateGate>
          <View style={{ flex: 1, backgroundColor: tokens.bg }}>
            <View style={{ flex: 1 }}>
              <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 260 }} />
            </View>
            <FarmerTabs />
            <ToastHost />
          </View>
        </ForcedUpdateGate>
      </ThemeProvider>
    </QueryClientProvider>
    </SafeAreaProvider>
  );
}
