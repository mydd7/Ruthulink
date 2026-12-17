import React, { useState } from 'react';
import { Card, Notice, ToggleRow } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, useSession } from '@rythulink/api';
import { syncAction } from '../src/lib';
import { ProfileScreen } from '../src/common-screens';
import { MY_SHOP } from '../src/lib';
import { useShop } from '../src/store';
import { useLiveShopProfile } from '../src/hooks';

export default function Profile() {
  const { t } = useT();
  const isOpen = useShop((s) => s.isOpen);
  const setOpen = useShop((s) => s.setOpen);
  const shopName = useShop((s) => s.shopName);
  const setOrders = useShop((s) => s.setOrders);
  const sessionName = useSession((s) => s.name);
  const [error, setError] = useState('');
  useLiveShopProfile();
  return (
    <ProfileScreen
      titleKey="appShop"
      displayName={shopName || sessionName || (DEMO_MODE ? MY_SHOP.name : t('appShop'))}
      onLogout={() => setOrders([])}
    >
      <Card index={2}>
        <ToggleRow
          label={isOpen ? t('openForOrders') : t('closedForOrders')}
          sub={isOpen ? t('shopOpen') : t('shopClosed')}
          value={isOpen}
          onChange={(open) => {
            setOpen(open);
            setError('');
            void syncAction('/shops/me', 'PATCH', { is_open: open }).then((result) => {
              if (result === 'error') {
                setOpen(!open); // server rejected: revert the toggle
                setError(t('errorGeneric'));
              }
            });
          }}
        />
        {error ? <Notice tone="warn" icon="alert-circle-outline">{error}</Notice> : null}
      </Card>
    </ProfileScreen>
  );
}
