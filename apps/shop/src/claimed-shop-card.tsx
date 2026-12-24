import React, { useState } from 'react';
import { Badge, Body, Caption, Card, SecondaryButton, Title } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';

/**
 * Already-claimed shop in claim search (#746, slice of #724). This card
 * used to be a dead end: not tappable, only an "Already claimed" badge,
 * with "register new" as the only visible path — inviting the duplicate
 * registration the directory exists to prevent. Now it explains the next
 * step (do not register a duplicate; contact support so the claim can be
 * checked) and offers the existing support screen. No contact details are
 * shown here: SUPPORT config (#4) stays the only source, via /support.
 */
export function ClaimedShopCard({ name, place, onSupport }: {
  name: string;
  place: string;
  onSupport: () => void;
}) {
  const { t } = useT();
  const [expanded, setExpanded] = useState(false);
  const label = [name, place, t('alreadyClaimed'), t('alreadyClaimedHint')]
    .filter(Boolean).join('. ');
  return (
    <>
      <Card onPress={() => setExpanded((v) => !v)} accessibilityLabel={label}>
        <Title>{name}</Title>
        {place ? <Body muted>{place}</Body> : null}
        <Badge label={t('alreadyClaimed')} tone="neutral" icon="check-circle-outline" />
        <Caption>{t('alreadyClaimedHint')}</Caption>
        {expanded ? <Body>{t('alreadyClaimedHelp')}</Body> : null}
      </Card>
      {expanded ? (
        <SecondaryButton label={t('support')} icon="lifebuoy" onPress={onSupport} />
      ) : null}
    </>
  );
}
