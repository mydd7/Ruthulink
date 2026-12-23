// #611: open a Support tel:/mailto: link, reporting failure instead of
// swallowing it so the screen can show an error notice.
export async function openSupportLink(
  url: string,
  open: (url: string) => Promise<unknown>,
): Promise<boolean> {
  try {
    await open(url);
    return true;
  } catch {
    return false;
  }
}
