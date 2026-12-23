import React from 'react';
import { Notice, SecondaryButton } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';

/**
 * Shop location pin on the claim form (#559). A set pin must stay
 * changeable: an owner who pinned from home (or whose GPS drifted) was
 * stuck with those coordinates — they were submitted as the shop's exact
 * location, with no way to re-pin short of restarting the app. The
 * button therefore stays after pinning, as "Change location"; a failed
 * re-pin keeps the previous pin (the caller only replaces it on success).
 */
export function ClaimPin({ pinned, locating, onPin }: {
  pinned: boolean;
  locating: boolean;
  onPin: () => void;
}) {
  const { t } = useT();
  return (
    <>
      {pinned ? (
        <Notice tone="ok" icon="map-marker-check-outline">{t('locationPinned')}</Notice>
      ) : null}
      <SecondaryButton
        label={locating ? t('loading') : pinned ? t('changeLocation') : t('useMyLocation')}
        icon="crosshairs-gps" disabled={locating}
        onPress={onPin} />
    </>
  );
}
