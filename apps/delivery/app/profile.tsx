import React from 'react';
import { Caption, Card } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, useSession } from '@rythulink/api';
import { ProfileScreen } from '../src/common-screens';
import { MY_DRIVER } from '../src/lib';
import { useDelivery } from '../src/store';
import { useLiveDriverProfile } from '../src/hooks';
import { OnlineCard } from '../src/OnlineCard';

export default function Profile() {
  const { t } = useT();
  const driverName = useDelivery((s) => s.driverName);
  const setOrders = useDelivery((s) => s.setOrders);
  const sessionName = useSession((s) => s.name);
  const profile = useLiveDriverProfile().data;
  return (
    <ProfileScreen
      titleKey="appDelivery"
      displayName={driverName || sessionName || (DEMO_MODE ? MY_DRIVER.name : t('appDelivery'))}
      onLogout={() => setOrders([])}
    >
      <OnlineCard index={2} />
      {profile ? (
        <Card index={3}>
          <Caption>{profile.rating !== undefined && profile.ratingCount
            ? t('driverRatingLine', { stars: profile.rating.toFixed(1), count: profile.ratingCount })
            : t('driverNoRatings')}</Caption>
        </Card>
      ) : null}
    </ProfileScreen>
  );
}
