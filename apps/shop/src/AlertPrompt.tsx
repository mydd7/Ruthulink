// One-time prompt on shop Home while new-order alerts are off (#258).
// The switch further down stays the place to change the setting; this card
// only makes sure an owner who never found it still hears about it.
import React from 'react';
import { View } from 'react-native';
import { Body, Card, Icon, Notice, SecondaryButton, useTheme } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';

/** Show the prompt only while alerts are off and it hasn't been dismissed. */
export function shouldShowAlertPrompt(alertsOn: boolean, dismissed: boolean): boolean {
  return !alertsOn && !dismissed;
}

export function AlertPrompt({ index, denied, busy, onTurnOn, onDismiss }: {
  index?: number; denied?: boolean;
  /** Permission + push-token flow in flight (#697): both buttons inert. */
  busy?: boolean;
  onTurnOn: () => void; onDismiss: () => void;
}) {
  const { t } = useT();
  const theme = useTheme();
  return (
    <Card index={index}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <Icon name="bell-ring-outline" size={26} color={theme.accent} />
        <View style={{ flex: 1, gap: 4 }}>
          <Body bold>{t('alertPromptTitle')}</Body>
          <Body muted>{t('alertPromptBody')}</Body>
        </View>
      </View>
      {denied ? <Notice tone="warn" icon="bell-off-outline">{t('alertsDenied')}</Notice> : null}
      {/* Stacked, not side by side: Telugu labels need the full width at 360px. */}
      <View style={{ gap: 8, marginTop: 12 }}>
        <SecondaryButton label={busy ? t('loading') : t('alertPromptOn')} icon="bell-outline"
          disabled={busy} onPress={onTurnOn} />
        <SecondaryButton label={t('alertPromptLater')} disabled={busy} onPress={onDismiss} />
      </View>
    </Card>
  );
}
