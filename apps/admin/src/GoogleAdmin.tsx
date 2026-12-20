// Admin Google sign-in UI (#268). Hidden entirely when no web client ID is
// configured, so the panel is unchanged until Sathish adds one.
import { useEffect, useRef, useState } from 'react';
import { fetchAdminMe, linkAdminGoogle, unlinkAdminGoogle, type AdminUser } from './api';
import { googleConfigured, renderGoogleButton } from './google';

/** Google's rendered button. Shows a plain note if the script can't load. */
export function GoogleButton(props: {
  onToken: (idToken: string) => void; onError: () => void; text?: 'signin_with' | 'continue_with';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const { onToken, onError, text } = props;
  useEffect(() => {
    if (!ref.current) return;
    renderGoogleButton(ref.current, onToken, onError, text).catch(() => setFailed(true));
    // Render once; GIS keeps the callback it was given.
  }, []);
  return failed
    ? <p className="meta">Google sign-in could not load. Check the connection, or use mobile and password.</p>
    : <div ref={ref} className="google-button" />;
}

export function googleLoginError(status: number, fallback?: string): string {
  if (status === 403) return 'This Google account is not linked to an admin. Log in with your mobile and password, then use “Link Google” at the top.';
  if (status === 503) return 'Google sign-in is not switched on on the server yet (GOOGLE_CLIENT_IDS).';
  if (status === 401) return 'Google could not confirm this sign-in. Try again, or use mobile and password.';
  if (status === 0) return 'Could not reach the server. It may still be waking up — try again in a minute.';
  return fallback ?? 'Google sign-in failed.';
}

export function googleLinkError(status: number, fallback?: string): string {
  if (status === 409) return 'This Google account is already used by another admin, or this admin already has a different Google account.';
  if (status === 503) return 'Google sign-in is not switched on on the server yet (GOOGLE_CLIENT_IDS).';
  if (status === 401) return 'Google could not confirm this account. Try again.';
  if (status === 0) return 'Could not reach the server. Try again in a minute.';
  return fallback ?? 'Could not link Google.';
}

/** Header control for a signed-in (live) admin: link or unlink Google. */
export function GoogleLinkControl() {
  const [me, setMe] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let live = true;
    void fetchAdminMe().then((r) => { if (live && r.ok && r.data) setMe(r.data); });
    return () => { live = false; };
  }, []);
  if (!googleConfigured() || !me) return null;

  const link = async (idToken: string) => {
    setBusy(true); setMsg('');
    const r = await linkAdminGoogle(idToken);
    setBusy(false);
    if (r.ok && r.data) { setMe(r.data); setMsg('Google linked. Next time you can sign in with Google.'); }
    else setMsg(googleLinkError(r.status, r.error));
  };
  const unlink = async () => {
    setBusy(true); setMsg('');
    const r = await unlinkAdminGoogle();
    setBusy(false);
    if (r.ok && r.data) { setMe(r.data); setMsg('Google unlinked.'); }
    else setMsg(r.error ?? 'Could not unlink Google.');
  };

  return (
    <div className="google-link" aria-live="polite">
      {me.google_linked ? (
        <>
          <span className="meta">Google linked</span>
          {me.has_password ? (
            <button type="button" className="secondary" disabled={busy} onClick={() => void unlink()}>Unlink Google</button>
          ) : null}
        </>
      ) : (
        <>
          <span className="meta">Link Google:</span>
          <GoogleButton text="continue_with" onToken={(t) => void link(t)}
            onError={() => setMsg('Google sign-in was cancelled or failed.')} />
        </>
      )}
      {msg ? <span className="meta" role="status">{msg}</span> : null}
    </div>
  );
}
