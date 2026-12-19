import React, { useState } from 'react';
import { Caption, Card, Notice, ToggleRow } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, useSession } from '@rythulink/api';
import { ProfileScreen } from '../src/common-screens';
import { MY_DRIVER, syncAction } from '../src/lib';
import { useDelivery } from '../src/store';
import { useLiveDriverProfile } from '../src/hooks';
import { enableTripAlerts } from '../src/alerts';

export default function Profile() {
  const { t } = useT();
  const isOnline = useDelivery((s) => s.isOnline);
  const setOnline = useDelivery((s) => s.setOnline);
  const driverName = useDelivery((s) => s.driverName);
  const setOrders = useDelivery((s) => s.setOrders);
  const sessionName = useSession((s) => s.name);
  const [error, setError] = useState('');
  const profile = useLiveDriverProfile().data;
  return (
    <ProfileScreen
      titleKey="appDelivery"
      displayName={driverName || sessionName || (DEMO_MODE ? MY_DRIVER.name : t('appDelivery'))}
      onLogout={() => setOrders([])}
    >
      <Card index={2}>
        <ToggleRow
          label={isOnline ? t('online') : t('offline')}
          sub={t('deliveryHomeSub')}
          value={isOnline}
          onChange={(online) => {
            setOnline(online);
            setError('');
            // Going online means "send me trips": ask to ring for new ones.
            if (online) void enableTripAlerts();
            void syncAction('/drivers/me', 'PATCH', { is_online: online }).then((result) => {
              if (result === 'error') {
                setOnline(!online);
                setError(t('errorGeneric'));
              }
            });
          }}
        />
        {error ? <Notice tone="warn" icon="alert-circle-outline">{error}</Notice> : null}
        {profile ? (
          <Caption>{profile.rating !== undefined && profile.ratingCount
            ? t('driverRatingLine', { stars: profile.rating.toFixed(1), count: profile.ratingCount })
            : t('driverNoRatings')}</Caption>
        ) : null}
      </Card>
    </ProfileScreen>
  );
}
