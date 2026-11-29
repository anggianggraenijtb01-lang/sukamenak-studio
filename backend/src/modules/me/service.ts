import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { queryOne, query } from '../../db/pool.js';
import { withTx } from '../../db/tx.js';
import { AppError, forbidden, notFound } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { invalidateUserCache } from '../../middleware/auth.js';
import { createAsset, softDeleteAssets } from '../../storage/assets.js';
import { assetUrl } from '../../storage/urls.js';
import { processUploadedImage } from '../../storage/image.js';
import type { SessionDTO } from '../auth/dto.js';
import { revokeAllSessions, startSession } from '../auth/service.js';
import { toMeUserDTO, type MeUserDTO, type MeUserRow } from './dto.js';
import { getUsage, type UsageSummary } from './usage.js';

/**
 * Selected from `users` (also usable in UPDATE ... RETURNING). The avatar key is a correlated
 * subquery so a soft-deleted asset reads as "no avatar".
 */
const USER_COLUMNS = `id, email, name, role, is_active, last_login_at, created_at,
  (SELECT a.storage_key FROM assets a WHERE a.id = users.avatar_asset_id AND a.deleted_at IS NULL) AS avatar_storage_key`;

async function loadUser(userId: string): Promise<MeUserRow> {
  const row = await queryOne<MeUserRow & { deleted_at: Date | null }>(
    `SELECT ${USER_COLUMNS}, deleted_at FROM users WHERE id = $1`,
    [userId],
  );
  if (!row || row.deleted_at) throw notFound('Pengguna');
  return row;
}

export async function getMe(userId: string): Promise<{ user: MeUserDTO; usage: UsageSummary }> {
  const [user, usage] = await Promise.all([loadUser(userId), getUsage(userId)]);
  return { user: toMeUserDTO(user), usage };
}

/** Points the user at `assetId` (null clears it) and returns the avatar asset it replaced. */
async function swapAvatar(userId: string, assetId: string | null): Promise<string | null> {
  return withTx(async (client) => {
    const { rows } = await client.query<{ avatar_asset_id: string | null }>(
      'SELECT avatar_asset_id FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
      [userId],
    );
    const before = rows[0];
    if (!before) throw notFound('Pengguna');
    await client.query('UPDATE users SET avatar_asset_id = $2, updated_by = id WHERE id = $1', [userId, assetId]);
    return before.avatar_asset_id;
  });
}

/** Stores a sanitised copy of the upload as the profile photo; the replaced photo and its file are removed. */
export async function setAvatar(userId: string, upload: Buffer): Promise<{ user: MeUserDTO }> {
  const image = await processUploadedImage(upload);
  const asset = await createAsset({
    buffer: image.buffer,
    mime: image.mime,
    width: image.width,
    height: image.height,
    kind: 'avatar',
    prefix: 'avatars',
    ownerId: userId,
  });
  let previous: string | null;
  try {
    previous = await swapAvatar(userId, asset.id);
  } catch (err) {
    await softDeleteAssets([asset.id]).catch(() => undefined);
    throw err;
  }
  await softDeleteAssets([previous]);
  return { user: toMeUserDTO(await loadUser(userId)) };
}

/** Removes the profile photo; a user without one gets the same response. */
export async function clearAvatar(userId: string): Promise<{ user: MeUserDTO }> {
  const previous = await swapAvatar(userId, null);
  await softDeleteAssets([previous]);
  return { user: toMeUserDTO(await loadUser(userId)) };
}

export interface UpdateMeInput {
  name?: string;
  current_password?: string;
  new_password?: string;
}

/** Returns a fresh session when the password changed (all older sessions are revoked). */
export async function updateMe(
  userId: string,
  input: UpdateMeInput,
): Promise<{ user: MeUserDTO; session?: { dto: SessionDTO; refreshToken: string } }> {
  if (input.new_password !== undefined) {
    const current = await queryOne<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (!current || !(await verifyPassword(input.current_password ?? '', current.password_hash))) {
      throw new AppError('INVALID_CREDENTIALS', 'Kata sandi saat ini salah');
    }
  }
  const newHash = input.new_password !== undefined ? await hashPassword(input.new_password) : null;

  const result = await withTx(async (client) => {
    const { rows } = await client.query<MeUserRow>(
      `UPDATE users
          SET name = COALESCE($2, name),
              password_hash = COALESCE($3, password_hash),
              updated_by = id
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING ${USER_COLUMNS}`,
      [userId, input.name ?? null, newHash],
    );
    const user = rows[0];
    if (!user) throw notFound('Pengguna');
    if (newHash) {
      await revokeAllSessions(client, userId);
      const { session, refreshToken } = await startSession(client, user);
      return { user, session: { dto: session, refreshToken } };
    }
    return { user, session: undefined };
  });

  invalidateUserCache(userId);
  return { user: toMeUserDTO(result.user), session: result.session };
}

/** Everything we hold about the user (UU PDP data portability). Contains no final prompts or secrets. */
export async function exportMyData(userId: string): Promise<Record<string, unknown>> {
  const user = await loadUser(userId);
  const [generations, savedPrompts, improvements, usage, references, videos] = await Promise.all([
    query(
      `SELECT id, template_id, mode, subject, publication, status, slot_values, remarks,
              used_reference_image, reference_count_used, composited_text, degraded, error_code,
              consent_confirmed, archived_at, created_at
         FROM generations WHERE user_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
      [userId],
    ),
    query('SELECT id, title, body, source, created_at, updated_at FROM user_prompts WHERE user_id = $1 ORDER BY created_at', [
      userId,
    ]),
    query(
      `SELECT id, input_text, output_text, score_before, score_after, created_at
         FROM prompt_improvements WHERE user_id = $1 ORDER BY created_at`,
      [userId],
    ),
    query('SELECT date, success_count FROM usage_counters WHERE user_id = $1 ORDER BY date', [userId]),
    // Uploaded reference photos were missing from the export, even though they are the most personal
    // content the app holds. The URL is signed and short-lived, exactly like the one the app shows.
    query<{ id: string; role: string; label: string | null; created_at: Date; storage_key: string; mime: string; bytes: number }>(
      `SELECT r.id, r.role, r.label, r.created_at, a.storage_key, a.mime, a.bytes
         FROM reference_assets r JOIN assets a ON a.id = r.asset_id
        WHERE r.owner_id = $1 AND r.deleted_at IS NULL ORDER BY r.created_at`,
      [userId],
    ),
    query<{
      id: string;
      generation_id: string;
      status: string;
      duration_seconds: number;
      width: number;
      height: number;
      created_at: Date;
      finished_at: Date | null;
      storage_key: string | null;
    }>(
      `SELECT v.id, v.generation_id, v.status, v.duration_seconds, v.width, v.height, v.created_at, v.finished_at, a.storage_key
         FROM video_jobs v LEFT JOIN assets a ON a.id = v.result_asset_id
        WHERE v.user_id = $1 AND v.deleted_at IS NULL ORDER BY v.created_at`,
      [userId],
    ),
  ]);
  return {
    exported_at: new Date().toISOString(),
    profile: toMeUserDTO(user),
    generations,
    saved_prompts: savedPrompts,
    prompt_improvements: improvements,
    daily_usage: usage,
    references: references.map(({ storage_key, ...rest }) => ({ ...rest, url: assetUrl(storage_key) })),
    videos: videos.map(({ storage_key, ...rest }) => ({ ...rest, url: assetUrl(storage_key) })),
  };
}

/**
 * Right to erasure: anonymises the account in place and removes personal content. Rows that other
 * tables point at (generations, assets) are kept but stripped of personal data so statistics survive.
 */
export async function deleteMe(userId: string, password: string): Promise<void> {
  const row = await queryOne<{ password_hash: string; role: string }>(
    'SELECT password_hash, role FROM users WHERE id = $1 AND deleted_at IS NULL',
    [userId],
  );
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    throw new AppError('INVALID_CREDENTIALS', 'Kata sandi salah');
  }
  if (row.role === 'admin') throw forbidden('Akun admin tidak dapat dihapus lewat endpoint ini');
  const unusableHash = await hashPassword(randomUUID() + randomUUID());

  await withTx((client) => anonymizeUser(client, userId, unusableHash));
  invalidateUserCache(userId);
}

/**
 * Anonymises an account in place and removes its personal content (right to erasure). Rows other
 * tables point at (generations, assets) are kept but stripped of personal data so statistics survive.
 * Shared by the self-service `DELETE /me` and the admin soft delete.
 */
export async function anonymizeUser(client: PoolClient, userId: string, unusableHash: string): Promise<void> {
  await client.query(
    `UPDATE users
        SET email = 'deleted-' || id::text || '@deleted.invalid',
            name = 'Pengguna Terhapus',
            password_hash = $2,
            is_active = false,
            daily_limit_override = NULL,
            avatar_asset_id = NULL,
            deleted_at = now()
      WHERE id = $1`,
    [userId, unusableHash],
  );
  await revokeAllSessions(client, userId);
  await client.query('DELETE FROM user_prompts WHERE user_id = $1', [userId]);
  await client.query('DELETE FROM prompt_improvements WHERE user_id = $1', [userId]);
  await client.query('DELETE FROM reference_assets WHERE owner_id = $1', [userId]);
  await client.query(
    `UPDATE generations
        SET remarks = NULL, slot_values = '{}'::jsonb, reference_inputs = '[]'::jsonb,
            final_prompt_ciphertext = NULL, final_prompt_iv = NULL, final_prompt_auth_tag = NULL,
            deleted_at = COALESCE(deleted_at, now())
      WHERE user_id = $1`,
    [userId],
  );
  await client.query('UPDATE gallery_items SET is_hidden = true WHERE generation_id IN (SELECT id FROM generations WHERE user_id = $1)', [
    userId,
  ]);
  // A video job holds the poster key, the slot text in `props` and the rendered mp4. Erasure has to reach
  // it too, otherwise the row outlives the account with the user's own words in it.
  await client.query(
    `UPDATE video_jobs
        SET props = '{}'::jsonb, result_asset_id = NULL, deleted_at = COALESCE(deleted_at, now())
      WHERE user_id = $1`,
    [userId],
  );
  // The audit log keeps the fact that an email or a name changed, never the values themselves.
  await client.query(`UPDATE audit_logs SET diff = diff #- '{changed,email}' #- '{changed,name}' WHERE entity = 'user' AND entity_id = $1`, [
    userId,
  ]);
  // softDeleteAssets removes the files as well, so nothing has to wait for the retention sweep.
  const owned = await client.query<{ id: string }>('SELECT id FROM assets WHERE owner_id = $1 AND deleted_at IS NULL', [userId]);
  await softDeleteAssets(
    owned.rows.map((row) => row.id),
    client,
  );
}
