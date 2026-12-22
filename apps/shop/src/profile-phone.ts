import { isValidIndianPhone, normaliseIndianPhone } from '@rythulink/api';

export interface ShopPhoneDraft {
  /** 10-digit form sent to PATCH /shops/me (backend normalises too). */
  normalised: string;
  valid: boolean;
  /** Draft differs from the server number, ignoring +91/0 prefixes. */
  dirty: boolean;
  /**
   * Save must wait for a fix: the owner changed the phone to something
   * invalid/empty. An untouched empty phone (Google-registered shop)
   * does not block a UPI/hours-only save.
   */
  blocksSave: boolean;
}

/**
 * Profile phone field state (#450). The phone farmers call used to be
 * read-only in Profile, so a shop with no/old number could never fix it
 * even though PATCH /shops/me already accepts and validates `phone`.
 */
export function shopPhoneDraft(
  serverPhone: string | null | undefined,
  draft: string,
): ShopPhoneDraft {
  const normalised = normaliseIndianPhone(draft);
  const valid = isValidIndianPhone(draft);
  const dirty = normalised !== normaliseIndianPhone(serverPhone ?? '');
  return { normalised, valid, dirty, blocksSave: dirty && !valid };
}
