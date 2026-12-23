import { readFileSync } from 'fs';
import { join } from 'path';
import { nextDocumentPhoto } from './document-photo';

// #659: a failed bill-photo retake on the paid order screen discarded the
// bill already uploaded, so Mark ready sent no bill_photo_url. Same loss
// #653 fixed for the licence document; the order screen must use the same
// keep-previous helper and report the failure separately.
const orderScreen = readFileSync(
  join(__dirname, '..', 'app', 'order', '[id].tsx'), 'utf8');

describe('bill photo retake (#659)', () => {
  it('keeps the uploaded bill URL Mark ready sends when a retake fails', () => {
    const prev = { name: 'bill.jpg', url: 'https://files.example/bill.jpg' };
    const next = nextDocumentPhoto(prev, 'retake.jpg', null);
    expect(next.photo.url).toBe(prev.url);
    expect(next.failed).toBe(true);
  });

  it('order screen routes bill uploads through nextDocumentPhoto', () => {
    expect(orderScreen).toContain('nextDocumentPhoto(billPhoto, photo.name, url)');
    expect(orderScreen).not.toContain('setBillPhoto({ name: photo.name, url })');
  });

  it('failure notice is explicit state, so a kept bill still warns', () => {
    expect(orderScreen).toContain('billUploadFailed');
    expect(orderScreen).not.toContain('billPhoto && !billPhoto.url');
  });
});
