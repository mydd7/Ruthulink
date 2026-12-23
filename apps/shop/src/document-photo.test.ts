import { nextDocumentPhoto } from './document-photo';

describe('nextDocumentPhoto (#653)', () => {
  it('keeps the previously uploaded document when a re-upload fails', () => {
    const prev = { name: 'licence.jpg', url: 'https://files.example/licence.jpg' };
    const next = nextDocumentPhoto(prev, 'clearer.jpg', null);
    expect(next.photo).toEqual(prev);
    expect(next.failed).toBe(true);
  });

  it('replaces the document and clears the failure on a successful upload', () => {
    const prev = { name: 'licence.jpg', url: 'https://files.example/licence.jpg' };
    const next = nextDocumentPhoto(prev, 'clearer.jpg', 'https://files.example/clearer.jpg');
    expect(next.photo).toEqual({ name: 'clearer.jpg', url: 'https://files.example/clearer.jpg' });
    expect(next.failed).toBe(false);
  });

  it('first upload failing keeps today behaviour: failed photo, no document to submit', () => {
    const next = nextDocumentPhoto(null, 'licence.jpg', null);
    expect(next.photo).toEqual({ name: 'licence.jpg', url: null });
    expect(next.failed).toBe(true);
  });

  it('a failed retry after a failed first upload still has no document', () => {
    const prev = { name: 'licence.jpg', url: null };
    const next = nextDocumentPhoto(prev, 'retry.jpg', null);
    expect(next.photo).toEqual({ name: 'retry.jpg', url: null });
    expect(next.failed).toBe(true);
  });
});
