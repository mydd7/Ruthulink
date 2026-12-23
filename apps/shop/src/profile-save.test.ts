import { profileDraftChangedDuringSave, type ProfileDraft } from './profile-save';

// #565: Profile fields stay editable while shop details save. Completion
// used to clear `touched` unconditionally, so the profile-sync effect
// overwrote any phone/UPI/hours edit made during the save and the notice
// still said "Saved".
const submitted: ProfileDraft = {
  phone: '9876543210', upi: 'shop@okbank', openHour: 8, closeHour: 20,
};

describe('profileDraftChangedDuringSave (#565)', () => {
  it('no edit during save is not a change', () => {
    expect(profileDraftChangedDuringSave(submitted, { ...submitted })).toBe(false);
  });

  it('a phone edit during save is a change', () => {
    expect(profileDraftChangedDuringSave(submitted, { ...submitted, phone: '9876543211' })).toBe(true);
  });

  it('a UPI edit during save is a change', () => {
    expect(profileDraftChangedDuringSave(submitted, { ...submitted, upi: 'newshop@okbank' })).toBe(true);
  });

  it('an opening-hours edit during save is a change', () => {
    expect(profileDraftChangedDuringSave(submitted, { ...submitted, openHour: 7 })).toBe(true);
    expect(profileDraftChangedDuringSave(submitted, { ...submitted, closeHour: 21 })).toBe(true);
  });

  it('edit-then-revert to the submitted values is not a change', () => {
    expect(profileDraftChangedDuringSave(submitted, {
      phone: '9876543210', upi: 'shop@okbank', openHour: 8, closeHour: 20,
    })).toBe(false);
  });

  it('retyping the phone with a +91 prefix during save is not a change', () => {
    expect(profileDraftChangedDuringSave(submitted, { ...submitted, phone: '+919876543210' })).toBe(false);
  });

  it('trailing space typed in the UPI field is not a change (save trims it)', () => {
    expect(profileDraftChangedDuringSave(submitted, { ...submitted, upi: 'shop@okbank ' })).toBe(false);
  });
});
