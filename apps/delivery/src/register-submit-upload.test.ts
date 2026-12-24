import { readFileSync } from 'fs';
import { join } from 'path';

// #703: on Register the licence-photo button disabled itself while its
// photo uploaded, but Submit for approval only checked the submit request's
// own busy flag. Tapping Submit mid-upload either failed with the
// misleading "add a licence photo" error (first upload, photo still null)
// or submitted the OLD photo while a clearer replacement was still
// uploading, so admin checked the photo the driver meant to replace.
const register = readFileSync(join(__dirname, '..', 'app', 'register.tsx'), 'utf8');

describe('delivery Register submit waits for licence photo upload (#703)', () => {
  it('disables Submit and labels it photoUploading while the photo uploads', () => {
    expect(register).toContain("photoState === 'uploading' ? t('photoUploading')");
    expect(register).toContain("disabled={busy || photoState === 'uploading'}");
  });

  it('submit handler refuses to run while an upload is in flight', () => {
    expect(register).toContain("if (busy || photoState === 'uploading') return;");
  });
});
