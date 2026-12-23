// Uploaded-photo state for claim/register licence document (#653) and
// the paid order's bill photo (#659).
//
// A failed re-upload must not discard a document that already uploaded
// successfully: submit sends `photo?.url`, so replacing a good document
// with the failed attempt silently submits no document at all — exactly
// what admin needs to approve the shop. Keep the previous document and
// report the failure separately so the screen can still warn.
export interface DocumentPhoto {
  name: string;
  url: string | null;
}

export function nextDocumentPhoto(
  prev: DocumentPhoto | null,
  pickedName: string,
  url: string | null,
): { photo: DocumentPhoto; failed: boolean } {
  if (url) return { photo: { name: pickedName, url }, failed: false };
  if (prev?.url) return { photo: prev, failed: true };
  return { photo: { name: pickedName, url: null }, failed: true };
}
