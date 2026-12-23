import { UPI_PATTERN } from './orders';

/**
 * Inline field errors for the claim form (#553). The submit button is
 * disabled until the whole form is valid, so a disabled button alone
 * tells the owner nothing about which field to fix — a mistyped UPI or a
 * too-short licence number used to fail silently, unlike Register/Profile
 * which show the same errors under the field.
 *
 * Empty fields show no error: the owner has not typed yet, and a wall of
 * red on arrival reads as "this form is broken", not "fill me in". The
 * disabled submit still guards empty values; these errors only explain
 * values the owner actually entered. Keys are existing EN/TE strings.
 */
export interface ClaimFieldErrors {
  authorisationNo?: 'requiredField';
  upiId?: 'upiInvalid';
}

export function claimFieldErrors(
  authorisationNo: string,
  upiId: string,
): ClaimFieldErrors {
  const errors: ClaimFieldErrors = {};
  const licence = authorisationNo.trim();
  if (licence.length > 0 && licence.length < 3) {
    errors.authorisationNo = 'requiredField';
  }
  const upi = upiId.trim();
  if (upi.length > 0 && !UPI_PATTERN.test(upi)) {
    errors.upiId = 'upiInvalid';
  }
  return errors;
}
