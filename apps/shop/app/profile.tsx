import React from 'react';
import { Card, ToggleRow } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { syncAction } from '../src/lib';
import { ProfileScreen } from '../src/common-screens';
import { MY_SHOP } from '../src/lib';
import { useShop } from '../src/store';

export default function Profile() {
  const { t } = useT();
  const isOpen = useShop((s) => s.isOpen);
  const setOpen = useShop((s) => s.setOpen);
  return (
    <ProfileScreen titleKey="appShop" displayName={MY_SHOP.name}>
      <Card index={2}>
        <ToggleRow
          label={isOpen ? t('openForOrders') : t('closedForOrders')}
          sub={isOpen ? t('shopOpen') : t('shopClosed')}
          value={isOpen}
          onChange={(open) => {
            setOpen(open);
            void syncAction('/shops/me', 'PATCH', { is_open: open });
          }}
        />
      </Card>
    </ProfileScreen>
  );
}
