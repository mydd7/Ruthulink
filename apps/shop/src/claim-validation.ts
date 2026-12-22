import { isValidIndianPhone } from '@rythulink/api';
import type { TranslationKey } from '@rythulink/i18n';

/**
 * Claim-form phone (#534). The shop phone is optional — empty means the
 * backend falls back to the account phone — but a typed number must be a
 * real mobile: the backend 422s anything else, and the form used to send
 * it anyway and then blame the licence.
 */
export function claimPhoneValid(phone: string): boolean {
  return phone.trim() === '' || isValidIndianPhone(phone.trim());
}

/**
 * What a failed claim submit tells the owner. A 422 is not automatically
 * an expired licence (invalid phone/UPI/hours are 422 too) — only say so
 * when the server message actually says expired.
 */
export function claimSubmitErrorKey(
  status: number | undefined, message: string | undefined,
): TranslationKey {
  if (status === 409) return 'claimConflict';
  if (status === 422 && (message ?? '').toLowerCase().includes('expired')) {
    return 'licenceExpired';
  }
  return 'errorGeneric';
}
