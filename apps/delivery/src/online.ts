import { useRef, useState } from 'react';
import { useT } from '@rythulink/i18n';
import { syncAction } from './lib';
import { useDelivery } from './store';
import { enableTripAlerts } from './alerts';

export interface OnlineChangeDeps {
  setOnline: (online: boolean) => void;
  /** Ask to ring for new trips; only called when going online. */
  enableAlerts: () => Promise<unknown>;
  /** Save to the server; resolves 'error' when the server refused. */
  save: (online: boolean) => Promise<'ok' | 'queued' | 'error' | string>;
}

/**
 * One online/offline change (#253), shared by Home and Profile so both
 * behave the same: switch at once, ask for trip alerts when going online,
 * and put the switch back if the server refuses. Resolves true on success.
 */
export async function applyOnlineChange(online: boolean, deps: OnlineChangeDeps): Promise<boolean> {
  deps.setOnline(online);
  if (online) void deps.enableAlerts();
  const result = await deps.save(online);
  if (result === 'error') {
    deps.setOnline(!online);
    return false;
  }
  return true;
}

/** Online switch state for a screen: current value, change handler, error text. */
export function useOnlineToggle() {
  const { t } = useT();
  const isOnline = useDelivery((s) => s.isOnline);
  const setOnline = useDelivery((s) => s.setOnline);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const change = (online: boolean) => {
    if (saving.current) return; // the switch is busy while its own save runs
    saving.current = true;
    setError('');
    void applyOnlineChange(online, {
      setOnline,
      enableAlerts: enableTripAlerts,
      save: (value) => syncAction('/drivers/me', 'PATCH', { is_online: value }),
    }).then((ok) => {
      saving.current = false;
      if (!ok) setError(t('errorGeneric'));
    });
  };
  return { isOnline, change, error };
}
