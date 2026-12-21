import React from 'react';
import { Badge, Body, Card } from '@rythulink/ui';
import { useT, type TranslationKey } from '@rythulink/i18n';

const STEPS: TranslationKey[] = ['claimStep1', 'claimStep2', 'claimStep3'];

/**
 * The real claim flow in three steps (#307). Shown on the demo claim
 * screen, which has no live directory to search — without this it was a
 * near-blank page and a shop owner could not tell how claiming works.
 * No sample shops are invented; this only explains the live flow.
 */
export function ClaimSteps() {
  const { t } = useT();
  return (
    <>
      {STEPS.map((key, i) => (
        <Card key={key} index={i}>
          <Badge label={String(i + 1)} tone="ok" icon="storefront-outline" />
          <Body>{t(key)}</Body>
        </Card>
      ))}
    </>
  );
}
