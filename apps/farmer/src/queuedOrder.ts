// #456: what the farmer is told when an action saved offline is refused
// on replay. The only action the farmer app queues is POST /orders
// (checkout apiOrQueue), and the cart is already cleared by then — so a
// refusal must say plainly that the order did not reach the shop and must
// be placed again, never vanish silently. Pure so it is unit-tested; the
// root layout only renders the notices.
import type { RejectedAction } from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

export function queuedRejectionMessage(r: RejectedAction, t: Translate): string {
  if (r.action.method === 'POST' && r.action.path === '/orders') {
    return t('queuedOrderRejected');
  }
  // Never surface the raw server detail (English, possibly internal).
  return t('queuedRejectedOther', { reason: t('errorGeneric') });
}

/** Cap stacked notices at 3 (newest kept); never repeat the same one twice. */
export function appendRejectionNotice(list: string[], msg: string): string[] {
  if (list[list.length - 1] === msg) return list;
  return [...list, msg].slice(-3);
}
