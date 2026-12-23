import { normaliseIndianPhone } from '@rythulink/api';

/**
 * Shop-details draft on the Profile screen (#565): the fields the owner
 * can edit while a save is in flight.
 */
export interface ProfileDraft {
  phone: string;
  upi: string;
  openHour: number;
  closeHour: number;
}

/**
 * True when the owner edited phone/UPI/hours after the save snapshot was
 * taken. Completion must then keep those newer edits (stay `touched`, so
 * the profile-sync effect does not overwrite them with the submitted
 * snapshot) and leave them dirty for another save, instead of reporting
 * "Saved" over values that were never sent. UPI is compared trimmed and
 * phone normalised (+91/0 prefixes ignored), matching what the save sends.
 */
export function profileDraftChangedDuringSave(
  submitted: ProfileDraft,
  current: ProfileDraft,
): boolean {
  return normaliseIndianPhone(current.phone) !== normaliseIndianPhone(submitted.phone)
    || current.upi.trim() !== submitted.upi.trim()
    || current.openHour !== submitted.openHour
    || current.closeHour !== submitted.closeHour;
}
