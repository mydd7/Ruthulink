import React from 'react';
import { View } from 'react-native';
import { Card, Notice, PulseDot, ToggleRow, tokens, useTheme } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useOnlineToggle } from './online';

/**
 * Go online / offline right from Home (#253): it's the first thing a driver
 * does each shift. While online the status dot pulses (still when reduced
 * motion is on, via PulseDot); offline shows a still grey dot.
 */
export function OnlineCard({ index = 0 }: { index?: number }) {
  const { t } = useT();
  const theme = useTheme();
  const { isOnline, change, error } = useOnlineToggle();
  return (
    <Card index={index}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={{ width: 22, alignItems: 'center' }}>
          {isOnline ? <PulseDot color={theme.accent} /> : (
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: tokens.muted }} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <ToggleRow
            label={isOnline ? t('online') : t('offline')}
            sub={isOnline ? t('onlineHint') : t('goOnlineHint')}
            value={isOnline}
            onChange={change}
          />
        </View>
      </View>
      {error ? <Notice tone="warn" icon="alert-circle-outline">{error}</Notice> : null}
    </Card>
  );
}
