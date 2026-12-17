import React from 'react';
import { Card, ToggleRow } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { ProfileScreen } from '../src/common-screens';
import { MY_DRIVER, syncAction } from '../src/lib';
import { useDelivery } from '../src/store';

export default function Profile() {
  const { t } = useT();
  const isOnline = useDelivery((s) => s.isOnline);
  const setOnline = useDelivery((s) => s.setOnline);
  return (
    <ProfileScreen titleKey="appDelivery" displayName={MY_DRIVER.name}>
      <Card index={2}>
        <ToggleRow
          label={isOnline ? t('online') : t('offline')}
          sub={t('deliveryHomeSub')}
          value={isOnline}
          onChange={(online) => {
            setOnline(online);
            void syncAction('/drivers/me', 'PATCH', { is_online: online });
          }}
        />
      </Card>
    </ProfileScreen>
  );
}
