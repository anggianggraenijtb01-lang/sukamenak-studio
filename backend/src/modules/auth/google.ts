import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';

/** What the app needs from a Google ID token; everything else in the token is ignored. */
export interface GoogleIdentity {
  sub: string;
  email: string;
  name: string;
  emailVerified: boolean;
}

interface TokenInfo {
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  error_description?: string;
}

const TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo';
const TIMEOUT_MS = 5000;

const invalid = () => new AppError('GOOGLE_TOKEN_INVALID', 'Token Google tidak valid, coba masuk lagi');

/**
 * Verifies an ID token minted by Google Identity Services.
 *
 * The token comes from the browser, so it is checked against Google rather than trusted: `aud` must be this
 * app's client ID and the address must be verified, otherwise an attacker could sign in as any address they
 * can put in a token. Uses the tokeninfo endpoint on purpose — it needs no key material, no JWKS cache and no
 * extra dependency for a flow that runs once per login.
 */
export async function verifyGoogleIdToken(
  credential: string,
  clientId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GoogleIdentity> {
  let payload: TokenInfo;
  try {
    const res = await fetchImpl(`${TOKENINFO_URL}?id_token=${encodeURIComponent(credential)}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status >= 500) {
      throw new AppError('GOOGLE_VERIFY_UNAVAILABLE', 'Tidak bisa menghubungi Google, coba lagi');
    }
    if (!res.ok) throw invalid();
    payload = (await res.json()) as TokenInfo;
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.warn({ err }, 'Google token verification failed');
    throw new AppError('GOOGLE_VERIFY_UNAVAILABLE', 'Tidak bisa menghubungi Google, coba lagi');
  }

  if (payload.aud !== clientId) throw invalid();
  if (payload.email_verified !== true && payload.email_verified !== 'true') throw invalid();
  const sub = payload.sub;
  const email = payload.email;
  if (!sub || !email) throw invalid();

  return {
    sub,
    email: email.trim().toLowerCase(),
    name: payload.name?.trim() || email.slice(0, email.indexOf('@')) || email,
    emailVerified: true,
  };
}
