import { afterEach, describe, expect, it, vi } from 'vitest';
import { googleConfigured, loadGis } from './google';
import { googleLinkError, googleLoginError } from './GoogleAdmin';
import { API_URL, linkAdminGoogle, loginAdminWithGoogle, setAdminToken, unlinkAdminGoogle } from './api';

afterEach(() => { vi.unstubAllGlobals(); setAdminToken(null); });

describe('admin Google config (#268)', () => {
  it('is off without a real web client ID', () => {
    expect(googleConfigured('')).toBe(false);
    expect(googleConfigured('not-a-client')).toBe(false);
    expect(googleConfigured('123-abc.apps.googleusercontent.com')).toBe(true);
  });

  it('loads the GIS script once and resolves when google.accounts.id appears', async () => {
    const appended: { src: string; onload?: () => void }[] = [];
    const win: { google?: unknown } = {};
    const doc = {
      defaultView: win,
      createElement: () => ({}) as { src: string; onload?: () => void },
      head: { appendChild: (el: { src: string; onload?: () => void }) => { appended.push(el); } },
    } as unknown as Document;
    const p = loadGis(doc);
    expect(appended).toHaveLength(1);
    expect(appended[0]!.src).toBe('https://accounts.google.com/gsi/client');
    win.google = { accounts: { id: { initialize() {}, renderButton() {}, disableAutoSelect() {} } } };
    appended[0]!.onload!();
    await expect(p).resolves.toBeTruthy();
  });
});

describe('admin Google API (#268)', () => {
  it('signs in with role admin and keeps the session', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      access_token: 'jwt', token_type: 'bearer',
      user: { id: 'a1', phone: '9000000099', name: 'Boss', role: 'admin', google_linked: true },
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const r = await loginAdminWithGoogle('id-token');
    expect(r.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_URL}/auth/google`);
    expect(JSON.parse(String(init.body))).toEqual({ id_token: 'id-token', role: 'admin' });
  });

  it('a non-admin session from the server is refused', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      access_token: 'jwt', user: { id: 'f1', phone: null, name: 'F', role: 'farmer' },
    }), { status: 200 })));
    expect((await loginAdminWithGoogle('t')).ok).toBe(false);
  });

  it('links with POST and unlinks with DELETE on /me/google', async () => {
    setAdminToken('jwt');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      linked: true, user: { id: 'a1', phone: '9000000099', name: 'Boss', role: 'admin', google_linked: true },
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect((await linkAdminGoogle('t')).data?.google_linked).toBe(true);
    await unlinkAdminGoogle();
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    expect(calls[0]![0]).toBe(`${API_URL}/me/google`);
    expect(calls[0]![1].method).toBe('POST');
    expect(calls[1]![1].method).toBe('DELETE');
  });

  it('explains the not-linked and not-configured cases plainly', () => {
    expect(googleLoginError(403)).toMatch(/not linked/);
    expect(googleLoginError(503)).toMatch(/not switched on/);
    expect(googleLinkError(409)).toMatch(/already/);
  });
});
