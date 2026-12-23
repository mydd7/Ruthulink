/**
 * Opening an external link from the order detail screen (#645): Call
 * farmer, Call driver and the driver map. `Linking.openURL` rejects when
 * no dialer/maps app can open the link; the screen used to swallow that
 * with `.catch(() => undefined)`, so the tap looked dead exactly when the
 * owner needed to reach the farmer or driver. Returns whether the link
 * opened so the screen can show a notice on failure instead. The opener
 * is injected so this stays unit-testable without native modules.
 */
export async function openOrderLink(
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
