import { addressSaveValue, showSavedNotice, syncAddressDraft } from './addressDraft';

describe('addressDraft (#440)', () => {
  it('saved notice only while draft matches stored address', () => {
    expect(showSavedNotice('Main Road', 'Main Road', true)).toBe(true);
    // Editing after save must clear the notice (was: stayed green).
    expect(showSavedNotice('Main Road 2', 'Main Road', true)).toBe(false);
    expect(showSavedNotice('Main Road', 'Main Road', false)).toBe(false);
  });
  it('whitespace-only address never reads as saved', () => {
    expect(showSavedNotice('   ', '', true)).toBe(false);
    expect(addressSaveValue('  Main Road  ')).toBe('Main Road');
    expect(addressSaveValue('   ')).toBe('');
  });
  it('draft follows external changes only when not edited', () => {
    // Checkout edited the store address; untouched draft must follow.
    expect(syncAddressDraft('Old draft', 'Checkout address', false)).toBe('Checkout address');
    // Unsaved typing is never clobbered.
    expect(syncAddressDraft('Typing…', 'Checkout address', true)).toBe('Typing…');
  });
});
