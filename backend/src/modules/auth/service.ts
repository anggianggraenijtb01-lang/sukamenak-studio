import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { env } from '../../config/env.js';
import { queryOne } from '../../db/pool.js';
import { withTx } from '../../db/tx.js';
import { sha256Hex } from '../../lib/crypto.js';
import { AppError, unauthorized } from '../../lib/errors.js';
import { ACCESS_TTL_SECONDS, signAccessToken, signRefreshToken, verifyRefreshToken, type Role } from '../../lib/jwt.js';
import { hashPassword, verifyAgainstDummy, verifyPassword } from '../../lib/password.js';
import { invalidateUserCache } from '../../middleware/auth.js';
import { toUserDTO, type SessionDTO, type UserRow } from './dto.js';
import { verifyGoogleIdToken, type GoogleIdentity } from './google.js';

interface UserAuthRow extends UserRow {
  password_hash: string | null;
  deleted_at: Date | null;
}

export interface SessionResult {
  session: SessionDTO;
  refreshToken: string;
}

const USER_COLUMNS = 'id, email, name, role, is_active, last_login_at, created_at';

async function issueRefreshToken(client: PoolClient, userId: string, familyId: string): Promise<string> {
  const { token, jti, expiresAt } = signRefreshToken({ sub: userId, fam: familyId });
  await client.query(
    'INSERT INTO refresh_tokens (id, user_id, token_hash, family_id, expires_at) VALUES ($1, $2, $3, $4, $5)',
    [jti, userId, sha256Hex(token), familyId, expiresAt],
  );
  return token;
}

const buildSession = (user: UserRow, refreshToken: string): SessionResult => ({
  session: {
    user: toUserDTO(user),
    access_token: signAccessToken({ sub: user.id, role: user.role }),
    token_type: 'Bearer',
    expires_in: ACCESS_TTL_SECONDS,
  },
  refreshToken,
});

/** Opens a brand-new refresh-token family for the user (new login / registration). */
export async function startSession(client: PoolClient, user: UserRow): Promise<SessionResult> {
  const refreshToken = await issueRefreshToken(client, user.id, randomUUID());
  return buildSession(user, refreshToken);
}

export async function register(input: { email: string; password: string; name: string }): Promise<SessionResult> {
  const passwordHash = await hashPassword(input.password);
  try {
    return await withTx(async (client) => {
      // The role is never taken from the request: public registration always creates a creator.
      const { rows } = await client.query<UserRow>(
        `INSERT INTO users (email, password_hash, name, role, last_login_at)
         VALUES ($1, $2, $3, 'creator', now())
         RETURNING ${USER_COLUMNS}`,
        [input.email, passwordHash, input.name],
      );
      return startSession(client, rows[0] as UserRow);
    });
  } catch (err) {
    if (typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505') {
      throw new AppError('EMAIL_EXISTS', 'Email sudah terdaftar');
    }
    throw err;
  }
}

export async function login(input: { email: string; password: string }): Promise<SessionResult> {
  const user = await queryOne<UserAuthRow>(
    `SELECT ${USER_COLUMNS}, password_hash, deleted_at FROM users WHERE email = $1`,
    [input.email],
  );
  if (!user || user.deleted_at) {
    await verifyAgainstDummy(input.password);
    throw new AppError('INVALID_CREDENTIALS', 'Email atau kata sandi salah');
  }
  if (!user.password_hash || !(await verifyPassword(input.password, user.password_hash))) {
    throw new AppError('INVALID_CREDENTIALS', 'Email atau kata sandi salah');
  }
  if (!user.is_active) throw new AppError('ACCOUNT_INACTIVE', 'Akun Anda dinonaktifkan');

  return withTx(async (client) => {
    await client.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
    return startSession(client, user);
  });
}

/**
 * Sign-in with Google. The browser sends the ID token from Google Identity Services; this verifies it
 * against Google, then finds the account by Google subject, links an existing email, or creates a creator.
 * No password is stored for a Google-first account.
 */
export async function loginWithGoogle(
  credential: string,
  verify: (credential: string, clientId: string) => Promise<GoogleIdentity> = verifyGoogleIdToken,
): Promise<SessionResult> {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError('GOOGLE_LOGIN_DISABLED', 'Masuk dengan Google belum diaktifkan');
  }
  const identity = await verify(credential, env.GOOGLE_CLIENT_ID);

  try {
    return await withTx(async (client) => {
      const found = await client.query<UserAuthRow>(
        `SELECT ${USER_COLUMNS}, password_hash, deleted_at FROM users WHERE google_sub = $1`,
        [identity.sub],
      );
      let user = found.rows[0];

      if (user) {
        if (user.deleted_at) throw unauthorized('Akun tidak ditemukan, silakan daftar lagi');
        if (!user.is_active) throw new AppError('ACCOUNT_INACTIVE', 'Akun Anda dinonaktifkan');
        await client.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
      } else {
        const byEmail = await client.query<UserAuthRow>(
          `SELECT ${USER_COLUMNS}, password_hash, deleted_at FROM users WHERE email = $1`,
          [identity.email],
        );
        const existing = byEmail.rows[0];
        if (existing) {
          if (existing.deleted_at) throw unauthorized('Akun tidak ditemukan, silakan daftar lagi');
          if (!existing.is_active) throw new AppError('ACCOUNT_INACTIVE', 'Akun Anda dinonaktifkan');
          // The address is already ours: link this Google identity instead of creating a second account,
          // so the password that account may have keeps working.
          const linked = await client.query<UserRow>(
            `UPDATE users SET google_sub = $2, last_login_at = now() WHERE id = $1 RETURNING ${USER_COLUMNS}`,
            [existing.id, identity.sub],
          );
          user = linked.rows[0] as UserAuthRow;
          invalidateUserCache(existing.id);
        } else {
          const createdRow = await client.query<UserRow>(
            `INSERT INTO users (email, name, google_sub, role, last_login_at)
             VALUES ($1, $2, $3, 'creator', now())
             RETURNING ${USER_COLUMNS}`,
            [identity.email, identity.name, identity.sub],
          );
          user = createdRow.rows[0] as UserAuthRow;
        }
      }

      return startSession(client, user);
    });
  } catch (err) {
    if (typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505') {
      throw new AppError('GOOGLE_ACCOUNT_CONFLICT', 'Akun Google ini sudah tertaut ke pengguna lain');
    }
    throw err;
  }
}

type RefreshOutcome =
  | { kind: 'ok'; user: UserRow; refreshToken: string }
  | { kind: 'invalid' }
  | { kind: 'reuse' }
  | { kind: 'inactive' };

interface RefreshRow {
  id: string;
  user_id: string;
  family_id: string;
  expires_at: Date;
  revoked_at: Date | null;
}

/**
 * Rotates a refresh token. Presenting an already-rotated (revoked) token means it was stolen or
 * replayed, so the whole family is revoked. The revocation is committed before the error is thrown.
 */
export async function refresh(presentedToken: string): Promise<SessionResult> {
  const claims = verifyRefreshToken(presentedToken);
  if (!claims) throw unauthorized('Sesi tidak valid, silakan masuk kembali');

  const outcome = await withTx<RefreshOutcome>(async (client) => {
    const { rows } = await client.query<RefreshRow>(
      'SELECT id, user_id, family_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE',
      [sha256Hex(presentedToken)],
    );
    const row = rows[0];
    if (!row || row.id !== claims.jti || row.user_id !== claims.sub || row.family_id !== claims.fam) {
      return { kind: 'invalid' };
    }
    if (row.revoked_at) {
      await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [
        row.family_id,
      ]);
      return { kind: 'reuse' };
    }
    if (row.expires_at.getTime() <= Date.now()) return { kind: 'invalid' };

    const { rows: users } = await client.query<UserRow & { deleted_at: Date | null }>(
      `SELECT ${USER_COLUMNS}, deleted_at FROM users WHERE id = $1`,
      [row.user_id],
    );
    const user = users[0];
    if (!user || user.deleted_at) {
      await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [
        row.family_id,
      ]);
      return { kind: 'invalid' };
    }
    if (!user.is_active) return { kind: 'inactive' };

    const next = signRefreshToken({ sub: user.id, fam: row.family_id });
    await client.query(
      'INSERT INTO refresh_tokens (id, user_id, token_hash, family_id, expires_at) VALUES ($1, $2, $3, $4, $5)',
      [next.jti, user.id, sha256Hex(next.token), row.family_id, next.expiresAt],
    );
    await client.query('UPDATE refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1', [row.id, next.jti]);
    return { kind: 'ok', user, refreshToken: next.token };
  });

  switch (outcome.kind) {
    case 'ok':
      return buildSession(outcome.user, outcome.refreshToken);
    case 'inactive':
      throw new AppError('ACCOUNT_INACTIVE', 'Akun Anda dinonaktifkan');
    case 'reuse':
    case 'invalid':
      throw unauthorized('Sesi tidak valid, silakan masuk kembali');
  }
}

/** Revokes the whole token family behind `presentedToken`. Silent for unknown or malformed tokens. */
export async function logout(presentedToken: string | undefined): Promise<void> {
  if (!presentedToken) return;
  const claims = verifyRefreshToken(presentedToken);
  if (!claims) return;
  await withTx(async (client) => {
    await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [
      claims.fam,
    ]);
  });
}

export async function revokeAllSessions(client: PoolClient, userId: string): Promise<void> {
  await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
}

export type { Role };
