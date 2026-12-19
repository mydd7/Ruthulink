import React from 'react';
import { Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useCatalogue } from '@rythulink/api';

/** dd/mm hh:mm in local time; plain digits read the same in EN and TE. */
export function formatSavedAt(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Honest label while screens show the saved product list (#14). */
export function SavedCatalogueNotice() {
  const { t } = useT();
  const servedFromCache = useCatalogue((s) => s.servedFromCache);
  const savedAt = useCatalogue((s) => s.savedAt);
  if (!servedFromCache || savedAt === null) return null;
  return (
    <Notice tone="warn" icon="cloud-off-outline">
      {t('savedCatalogue', { date: formatSavedAt(savedAt) })}
    </Notice>
  );
}
