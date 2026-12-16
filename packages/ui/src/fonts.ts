// v3 custom typography loader. Plus Jakarta Sans (Latin display/body) +
// Noto Sans Telugu (Telugu), weights 400/600/700/800 only — subset by weight
// to keep low-end Android bundles light. Apps hold the splash screen until
// `ready` (loaded OR failed) so text never flashes in a fallback face, and a
// font failure degrades gracefully to the system font.
import { useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular, PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  NotoSansTelugu_400Regular, NotoSansTelugu_600SemiBold,
  NotoSansTelugu_700Bold, NotoSansTelugu_800ExtraBold,
} from '@expo-google-fonts/noto-sans-telugu';

export function useAppFonts(): { ready: boolean; loaded: boolean } {
  const [loaded, error] = useFonts({
    'Jakarta-Regular': PlusJakartaSans_400Regular,
    'Jakarta-SemiBold': PlusJakartaSans_600SemiBold,
    'Jakarta-Bold': PlusJakartaSans_700Bold,
    'Jakarta-ExtraBold': PlusJakartaSans_800ExtraBold,
    'Telugu-Regular': NotoSansTelugu_400Regular,
    'Telugu-SemiBold': NotoSansTelugu_600SemiBold,
    'Telugu-Bold': NotoSansTelugu_700Bold,
    'Telugu-ExtraBold': NotoSansTelugu_800ExtraBold,
  });
  // Safety net: never trap the user on splash if font loading hangs (slow 3G).
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setTimedOut(true), 3000);
    return () => clearTimeout(id);
  }, []);
  return { ready: loaded || !!error || timedOut, loaded };
}
