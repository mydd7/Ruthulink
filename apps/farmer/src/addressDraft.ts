/** Addresses screen draft state (#440).
 *
 * The screen keeps a local draft over the store address (checkout edits the
 * store address directly). The "Saved" notice must only show while the
 * draft actually equals what is stored, and an untouched draft must follow
 * external address changes instead of overwriting them on Save. */

/** What Save stores: trimmed, so whitespace-only is empty (checkout
 *  already treats it as missing). */
export function addressSaveValue(draft: string): string {
  return draft.trim();
}

export function showSavedNotice(draft: string, address: string, saved: boolean): boolean {
  const value = draft.trim();
  return saved && value !== '' && value === address.trim();
}

/** Draft to show when the stored address changes: follow it unless the
 *  farmer has unsaved edits. */
export function syncAddressDraft(draft: string, address: string, edited: boolean): string {
  return edited ? draft : address;
}
