// Google sign-in for admin web (#268) via Google Identity Services (GIS).
// Off unless VITE_GOOGLE_WEB_CLIENT_ID is set at build time (a public web
// OAuth client ID whose Authorized JavaScript origins include the admin
// origin). GIS hands back a Google ID token; the backend verifies it and
// only signs in an admin who already linked that Google account.

export const GOOGLE_WEB_CLIENT_ID: string =
  ((import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined) ?? '').trim();
export const googleConfigured = (id: string = GOOGLE_WEB_CLIENT_ID) => /\.apps\.googleusercontent\.com$/.test(id);

const GIS_SRC = 'https://accounts.google.com/gsi/client';

interface GisId {
  initialize(cfg: {
    client_id: string; callback: (r: { credential?: string }) => void;
    auto_select?: boolean; cancel_on_tap_outside?: boolean; ux_mode?: 'popup' | 'redirect';
  }): void;
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
  disableAutoSelect(): void;
}
type GisWindow = Window & { google?: { accounts?: { id?: GisId } } };

let loading: Promise<GisId> | null = null;

/** Load the GIS script once; rejects if it cannot load (offline, blocked). */
export function loadGis(doc: Document = document): Promise<GisId> {
  const ready = () => (doc.defaultView as GisWindow | null)?.google?.accounts?.id;
  const existing = ready();
  if (existing) return Promise.resolve(existing);
  if (loading) return loading;
  loading = new Promise<GisId>((resolve, reject) => {
    const script = doc.createElement('script');
    script.src = GIS_SRC; script.async = true; script.defer = true;
    script.onload = () => { const id = ready(); if (id) resolve(id); else reject(new Error('Google sign-in did not load')); };
    script.onerror = () => reject(new Error('Google sign-in did not load'));
    doc.head.appendChild(script);
  }).catch((e) => { loading = null; throw e; });
  return loading;
}

/** Render Google's own button into `el`; `onToken` gets the ID token. */
export async function renderGoogleButton(
  el: HTMLElement, onToken: (idToken: string) => void, onError: () => void,
  text: 'signin_with' | 'continue_with' = 'signin_with',
): Promise<void> {
  const id = await loadGis(el.ownerDocument);
  id.initialize({
    client_id: GOOGLE_WEB_CLIENT_ID,
    callback: (r) => { if (r.credential) onToken(r.credential); else onError(); },
    auto_select: false, cancel_on_tap_outside: true, ux_mode: 'popup',
  });
  el.innerHTML = '';
  id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', text, shape: 'rectangular', width: 280 });
}
