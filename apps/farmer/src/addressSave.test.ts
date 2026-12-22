import { addressSaveNotice } from './addressSave';

describe('addressSaveNotice', () => {
  it('shows Saved right after saving an unchanged draft', () => {
    expect(addressSaveNotice('House 1, Kodad', 'House 1, Kodad', true)).toBe('saved');
  });

  it('shows Not saved when the draft is edited after saving', () => {
    expect(addressSaveNotice('House 2, Kodad', 'House 1, Kodad', true)).toBe('unsaved');
  });

  it('shows Not saved for an unsaved first draft', () => {
    expect(addressSaveNotice('House 1, Kodad', '', false)).toBe('unsaved');
  });

  it('shows nothing when the draft matches and nothing was just saved', () => {
    expect(addressSaveNotice('House 1, Kodad', 'House 1, Kodad', false)).toBeNull();
    expect(addressSaveNotice('', '', false)).toBeNull();
  });

  it('ignores leading/trailing spaces alone', () => {
    expect(addressSaveNotice('  House 1, Kodad ', 'House 1, Kodad', true)).toBe('saved');
  });
});
