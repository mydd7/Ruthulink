import type { RejectedAction } from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';
import { syncErrorKey } from './orders';

/**
 * Owner-facing message for a queued shop action the server refused on
 * replay (#468): order steps, stock saves, profile/open-close changes.
 * Server text is English and may carry detail — show only the translated
 * reason, never the raw message.
 */
export function queuedRejectionMessage(
  r: RejectedAction,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
): string {
  return t('queuedRejectedOther', { reason: t(syncErrorKey(r.status, r.message)) });
}

/** Cap the refusal notices at 3, without stacking the same one twice. */
export function appendRejected(list: string[], msg: string): string[] {
  return list.includes(msg) ? list : [...list, msg].slice(-3);
}
