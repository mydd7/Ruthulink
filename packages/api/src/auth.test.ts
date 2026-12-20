import { googleErrorKey, isValidResetCode, linkGoogle, resetPasswordWithCode, unlinkGoogle } from './auth';
import { API_BASE, ApiError, NetworkError, getToken, setToken } from './client';

describe('password reset with a support code (issue #36)', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = realFetch; setToken(null); });

  it('accepts 8 digits, with spaces as people read them out', () => {
    expect(isValidResetCode('12345678')).toBe(true);
    expect(isValidResetCode('1234 5678')).toBe(true);
    expect(isValidResetCode('1234567')).toBe(false);
    expect(isValidResetCode('12345a78')).toBe(false);
    expect(isValidResetCode('')).toBe(false);
  });

  it('posts phone, role, code and new password, then keeps the new session', async () => {
    const fetchMock = jest.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({
      access_token: 'fresh', token_type: 'bearer',
      user: { id: 'u1', phone: '9876543210', email: null, role: 'shop', name: 'Lakshmi' },
    }), { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const r = await resetPasswordWithCode('9876543210', '1234 5678', 'newpass7', 'shop');
    expect(r.user.name).toBe('Lakshmi');
    expect(getToken()).toBe('fresh');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${API_BASE}/auth/password/reset`);
    expect(JSON.parse(String(init?.body))).toEqual({
      phone: '9876543210', role: 'shop', code: '12345678', new_password: 'newpass7',
    });
  });

  it('a wrong or expired code is an ApiError 400 and leaves no token', async () => {
    globalThis.fetch = jest.fn(async () => new Response(
      JSON.stringify({ detail: 'Invalid or expired reset code' }), { status: 400 },
    )) as unknown as typeof fetch;
    await expect(resetPasswordWithCode('9876543210', '00000000', 'newpass7', 'farmer'))
      .rejects.toEqual(expect.objectContaining({ status: 400 }));
    expect(getToken()).toBeNull();
  });
});

describe('Google link (#265)', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = realFetch; setToken(null); });

  it('links with the ID token on the signed-in session and unlinks with DELETE', async () => {
    setToken('session');
    const fetchMock = jest.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({
      linked: true, user: { id: 'u1', phone: '9876543210', email: 'a@example.com', role: 'farmer', name: 'A',
        google_linked: true, has_password: true },
    }), { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const r = await linkGoogle('id-token');
    expect(r.user.google_linked).toBe(true);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${API_BASE}/me/google`);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ id_token: 'id-token' });
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer session');
    await unlinkGoogle();
    expect(fetchMock.mock.calls[1]![1]?.method).toBe('DELETE');
  });

  it('maps failures to plain messages', () => {
    expect(googleErrorKey(new ApiError(409, 'taken'))).toBe('googleLinkTaken');
    expect(googleErrorKey(new ApiError(503, 'off'))).toBe('googleNotConfigured');
    expect(googleErrorKey(new ApiError(502, 'down'))).toBe('networkError');
    expect(googleErrorKey(new NetworkError(true))).toBe('networkError');
    expect(googleErrorKey(new ApiError(401, 'bad token'))).toBe('googleFailed');
  });
});
