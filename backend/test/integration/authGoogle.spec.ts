import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PASSWORD,
  api,
  pool,
  registerUser,
  refreshCookieOf,
  uniqueEmail,
  useDatabase,
} from '../helpers/api.js';
import { testEnv } from '../helpers/testEnv.js';

useDatabase();

interface GooglePayload {
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: string;
  name?: string;
}

const identity = (over: GooglePayload = {}): GooglePayload => ({
  aud: testEnv.GOOGLE_CLIENT_ID,
  sub: `g-${Math.random().toString(36).slice(2, 10)}`,
  email: uniqueEmail('google'),
  email_verified: 'true',
  name: 'Google User',
  ...over,
});

/** Answers the tokeninfo call the way Google does, without leaving the process. */
const stubTokenInfo = (payload: GooglePayload, status = 200): void => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      status === 200
        ? new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } })
        : new Response('{"error":"invalid_token"}', { status }),
    ),
  );
};

const postGoogle = (credential = 'x'.repeat(64)) => api().post('/api/v1/auth/google').send({ credential });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('POST /auth/google', () => {
  it('creates a passwordless creator for a new Google account and opens a session', async () => {
    const payload = identity();
    stubTokenInfo(payload);

    const res = await postGoogle();
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ email: payload.email, name: 'Google User', role: 'creator' });
    expect(res.body.data.access_token).toEqual(expect.any(String));
    expect(refreshCookieOf(res)).toEqual(expect.any(String));

    const { rows } = await pool.query<{ google_sub: string; password_hash: string | null; role: string }>(
      'SELECT google_sub, password_hash, role FROM users WHERE email = $1',
      [payload.email],
    );
    expect(rows[0]).toMatchObject({ google_sub: payload.sub, password_hash: null, role: 'creator' });
  });

  it('signs an existing email back in and links the Google subject, keeping the password', async () => {
    const created = await registerUser({ email: uniqueEmail('link'), password: PASSWORD, name: 'Linker' });
    stubTokenInfo(identity({ email: created.email, name: 'Linker' }));

    const res = await postGoogle();
    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(created.id);

    const { rows } = await pool.query<{ google_sub: string | null; password_hash: string | null }>(
      'SELECT google_sub, password_hash FROM users WHERE id = $1',
      [created.id],
    );
    expect(rows[0]?.google_sub).toEqual(expect.any(String));
    expect(rows[0]?.password_hash).toEqual(expect.any(String));

    // The password still works: linking must not turn the account into a Google-only one.
    const login = await api().post('/api/v1/auth/login').send({ email: created.email, password: PASSWORD });
    expect(login.status).toBe(200);
  });

  it('rejects a token minted for another client id', async () => {
    stubTokenInfo(identity({ aud: 'someone-else.apps.googleusercontent.com' }));
    const res = await postGoogle();
    expect(res.status).toBe(401);
    expect(res.body.error_code).toBe('GOOGLE_TOKEN_INVALID');
  });

  it('rejects an unverified address', async () => {
    stubTokenInfo(identity({ email_verified: 'false' }));
    const res = await postGoogle();
    expect(res.status).toBe(401);
    expect(res.body.error_code).toBe('GOOGLE_TOKEN_INVALID');
  });

  it('reports Google being unreachable as 502, not as bad credentials', async () => {
    stubTokenInfo({}, 500);
    const res = await postGoogle();
    expect(res.status).toBe(502);
    expect(res.body.error_code).toBe('GOOGLE_VERIFY_UNAVAILABLE');
  });

  it('refuses a missing credential before calling Google', async () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    const res = await api().post('/api/v1/auth/google').send({});
    expect(res.status).toBe(400);
    expect(res.body.error_code).toBe('VALIDATION_ERROR');
    expect(spy).not.toHaveBeenCalled();
  });

  it('does not let a password log in to a Google-only account', async () => {
    const payload = identity();
    stubTokenInfo(payload);
    expect((await postGoogle()).status).toBe(200);

    const res = await api().post('/api/v1/auth/login').send({ email: payload.email, password: PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.error_code).toBe('INVALID_CREDENTIALS');
  });

  it('lets the browser load the Google script and frame through the CSP', async () => {
    const res = await api().get('/api/v1/health');
    const csp = String(res.headers['content-security-policy'] ?? '');
    expect(csp).toMatch(/script-src[^;]*https:\/\/accounts\.google\.com/);
    expect(csp).toMatch(/frame-src[^;]*https:\/\/accounts\.google\.com/);
    expect(csp).toMatch(/img-src[^;]*googleusercontent\.com/);
  });
});

describe('Google popup headers', () => {
  it('keeps window.opener for the Google popup', async () => {
    const res = await api().get('/api/v1/health');
    expect(String(res.headers['cross-origin-opener-policy'])).toBe('same-origin-allow-popups');
  });
});
