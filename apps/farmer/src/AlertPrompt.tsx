// Asked once, on an order that is still going on (#711): that is when the
// farmer sees why alerts help. The switch in Profile changes it later.
import React, { useState } from 'react';
import { View } from 'react-native';
import { Body, Card, Icon, Notice, SecondaryButton, ToggleRow, useTheme } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { stopPushes, turnOnAlerts } from './alerts';
import { useFarmer } from './store';

/** Turn alerts on from a tap. `denied` = the phone settings block them. */
function useAlertSwitch() {
  const { lang } = useT();
  const setAlertsOn = useFarmer((s) => s.setAlertsOn);
  const setDismissed = useFarmer((s) => s.setAlertPromptDismissed);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const turnOn = async () => {
    if (busy) return;
    setBusy(true);
    const allowed = await turnOnAlerts(lang);
    setBusy(false);
    setDenied(!allowed);
    if (allowed) { setAlertsOn(true); setDismissed(true); }
  };
  const turnOff = () => { setDenied(false); setAlertsOn(false); void stopPushes(); };
  return { denied, busy, turnOn, turnOff };
}

export function AlertPrompt() {
  const { t } = useT();
  const theme = useTheme();
  const alertsOn = useFarmer((s) => s.alertsOn);
  const dismissed = useFarmer((s) => s.alertPromptDismissed);
  const setDismissed = useFarmer((s) => s.setAlertPromptDismissed);
  const { denied, busy, turnOn } = useAlertSwitch();
  if (alertsOn || dismissed) return null;
  return (
    <Card index={1}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <Icon name="bell-ring-outline" size={26} color={theme.accent} />
        <View style={{ flex: 1, gap: 4 }}>
          <Body bold>{t('farmerAlertTitle')}</Body>
          <Body muted>{t('farmerAlertBody')}</Body>
        </View>
      </View>
      {denied ? <Notice tone="warn" icon="bell-off-outline">{t('farmerAlertDenied')}</Notice> : null}
      {/* Stacked: Telugu labels need the full width at 360px. */}
      <View style={{ gap: 8, marginTop: 12 }}>
        <SecondaryButton label={busy ? t('loading') : t('farmerAlertOn')} icon="bell-outline" disabled={busy}
          onPress={() => { void turnOn(); }} />
        <SecondaryButton label={t('alertPromptLater')} disabled={busy} onPress={() => setDismissed(true)} />
      </View>
    </Card>
  );
}

/** The switch in Profile. */
export function AlertSwitch() {
  const { t } = useT();
  const alertsOn = useFarmer((s) => s.alertsOn);
  const { denied, turnOn, turnOff } = useAlertSwitch();
  return (
    <Card index={2}>
      <ToggleRow label={t('farmerAlertSwitch')} sub={t(alertsOn ? 'farmerAlertSwitchOn' : 'farmerAlertSwitchOff')}
        value={alertsOn} onChange={(on) => { if (on) void turnOn(); else turnOff(); }} />
      {denied ? <Notice tone="warn" icon="bell-off-outline">{t('farmerAlertDenied')}</Notice> : null}
    </Card>
  );
}
