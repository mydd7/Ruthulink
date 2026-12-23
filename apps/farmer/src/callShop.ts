// #651: open the dialler for a shop's number, reporting failure
// instead of swallowing it so the screen can show an error notice.
export async function openCallShop(
  phone: string,
  open: (url: string) => Promise<unknown>,
): Promise<boolean> {
  try {
    await open(`tel:${phone}`);
    return true;
  } catch {
    return false;
  }
}
