import React from 'react';
import { Caption, Card, Notice, SecondaryButton } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, useSession } from '@rythulink/api';
import { ProfileScreen } from '../src/common-screens';
import { MY_DRIVER } from '../src/lib';
import { useDelivery } from '../src/store';
import { useLiveDriverProfile } from '../src/hooks';
import { OnlineCard } from '../src/OnlineCard';
import { profileRatingState } from '../src/profile-rating';

export default function Profile() {
  const { t } = useT();
  const driverName = useDelivery((s) => s.driverName);
  const setOrders = useDelivery((s) => s.setOrders);
  const sessionName = useSession((s) => s.name);
  const loggedIn = useSession((s) => s.loggedIn);
  const profileQuery = useLiveDriverProfile();
  const profile = profileQuery.data;
  // #496: loading/error used to make the rating card silently disappear.
  const ratingState = profileRatingState({
    demo: DEMO_MODE, loggedIn, profile, isError: profileQuery.isError,
  });
  return (
    <ProfileScreen
      titleKey="appDelivery"
      displayName={driverName || sessionName || (DEMO_MODE ? MY_DRIVER.name : t('appDelivery'))}
      onLogout={() => setOrders([])}
    >
      <OnlineCard index={2} />
      {ratingState !== 'hidden' ? (
        <Card index={3}>
          {ratingState === 'loading' ? <Caption>{t('loading')}</Caption> : null}
          {ratingState === 'error' ? (
            <>
              <Notice tone="warn" icon="alert-circle-outline">{t('errorGeneric')}</Notice>
              <SecondaryButton label={t('retry')} icon="refresh"
                onPress={() => { void profileQuery.refetch(); }} />
            </>
          ) : null}
          {ratingState === 'rating' && profile?.rating !== undefined ? (
            <Caption>{t('driverRatingLine', {
              stars: profile.rating.toFixed(1), count: profile.ratingCount ?? 0,
            })}</Caption>
          ) : null}
          {ratingState === 'none' ? <Caption>{t('driverNoRatings')}</Caption> : null}
        </Card>
      ) : null}
    </ProfileScreen>
  );
}
