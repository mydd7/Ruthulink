import React from 'react';
import { Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';

/**
 * #738 (slice of #724): before a shop owner hands over licence + UPI
 * details, say what joining costs and where the money goes. Wording
 * follows Sathish's 2026-12-21 decision — shops fully free until real
 * orders exist, pricing later — so it says "free to join right now",
 * never "free forever". Shown on claim search and register.
 */
export function FreeJoinNotice() {
  const { t } = useT();
  return (
    <Notice tone="ok" icon="check-circle-outline">{t('shopFreeJoin')}</Notice>
  );
}
