/**
 * Addresses screen save feedback. "Saved" must only show while the draft
 * still matches the saved address: editing after a save used to leave the
 * green Saved notice up, so a farmer could leave thinking the new address
 * was stored while checkout kept using the old one.
 */
export type AddressSaveNotice = 'saved' | 'unsaved' | null;

export function addressSaveNotice(
  draft: string,
  savedAddress: string,
  justSaved: boolean,
): AddressSaveNotice {
  if (draft.trim() !== savedAddress.trim()) return 'unsaved';
  return justSaved ? 'saved' : null;
}
