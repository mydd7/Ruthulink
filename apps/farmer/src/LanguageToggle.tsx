import React from 'react';
import { View } from 'react-native';
import { AnimatedPressable, AppText, tokens } from '@rythulink/ui';
import { useLangStore, useT, type Lang } from '@rythulink/i18n';

/**
 * Compact EN / తెలుగు switch for the Home header (#736, part of #722).
 * The farmer flow is guest-first, so Home is the first screen; the big
 * LanguagePicker only lives on login/profile, which a Telugu-first farmer
 * should not have to find before he can read the app. Each segment is a
 * ≥48dp target; setLang persists via src/persist.ts, so the choice
 * survives restart. Labels reuse the existing english/telugu strings.
 */
export function LanguageToggle() {
  const { t } = useT();
  const lang = useLangStore((s) => s.lang);
  const setLang = useLangStore((s) => s.setLang);
  const segment = (key: Lang, short: string, labelKey: 'english' | 'telugu') => {
    const selected = lang === key;
    return (
      <AnimatedPressable
        accessibilityLabel={`${t('chooseLanguage')}: ${t(labelKey)}`}
        selected={selected}
        scaleTo={0.96}
        onPress={() => setLang(key)}
      >
        <View style={{
          minWidth: 52, minHeight: 48, paddingHorizontal: 12,
          alignItems: 'center', justifyContent: 'center', borderRadius: 999,
          backgroundColor: selected ? '#FFFFFF' : 'transparent',
        }}>
          <AppText style={{
            fontSize: 15, fontWeight: '700',
            color: selected ? tokens.ink : '#FFFFFF',
          }}>{short}</AppText>
        </View>
      </AnimatedPressable>
    );
  };
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', borderRadius: 999,
      backgroundColor: 'rgba(255,255,255,0.18)', padding: 3,
    }}>
      {segment('en', 'EN', 'english')}
      {segment('te', 'తెలుగు', 'telugu')}
    </View>
  );
}
