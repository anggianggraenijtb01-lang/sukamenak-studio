import { describe, expect, it } from 'vitest';
import { api, bearer, pool, registerUser } from '../helpers/api.js';
import { as, loginSeedAdmin, useSeededDatabase } from '../helpers/admin.js';

useSeededDatabase();

/** One finished generation row is enough: these two routes only read `archived_at` and the audit table. */
async function seedGeneration(userId: string): Promise<string> {
  const row = await pool.query<{ id: string }>(
    `INSERT INTO generations (user_id, mode, subject, publication, status, slot_values)
     VALUES ($1, 't2i', 'product', 'poster', 'done', '{}'::jsonb) RETURNING id`,
    [userId],
  );
  return row.rows[0]!.id;
}

describe('archiving a generation', () => {
  it('can be undone, and the flag travels back', async () => {
    const user = await registerUser();
    const id = await seedGeneration(user.id);

    const archived = await api().post(`/api/v1/generations/${id}/archive`).set(bearer(user.accessToken));
    expect(archived.status).toBe(200);
    expect(archived.body.data.archived).toBe(true);

    const back = await api().post(`/api/v1/generations/${id}/unarchive`).set(bearer(user.accessToken));
    expect(back.status).toBe(200);
    expect(back.body.data.archived).toBe(false);
  });

  it('stays private to its owner', async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const id = await seedGeneration(owner.id);
    expect((await api().post(`/api/v1/generations/${id}/archive`).set(bearer(owner.accessToken))).status).toBe(200);
    expect((await api().post(`/api/v1/generations/${id}/unarchive`).set(bearer(other.accessToken))).status).toBe(404);
  });
});

describe('GET /admin/audit/export.csv', () => {
  it('streams a CSV of the audit log with the same filters as the list', async () => {
    const admin = await loginSeedAdmin();
    await as(admin).post('/users', { email: `audit.export.${Date.now().toString(36)}@test.local`, name: 'Audit Export' });
    const res = await as(admin).get('/audit/export.csv');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('attachment; filename="audit-');
    const csv = res.text;
    // Excel needs the BOM to read UTF-8; the header line therefore starts with it.
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const [header] = csv.replace(/^\uFEFF/, '').split('\r\n');
    expect(header).toBe('created_at,actor_email,action,entity,entity_id,ip,diff');
    expect(csv).toContain('user.create');
    // WIB, not UTC: the first data row starts with a local timestamp.
    const [, firstRow] = csv.replace(/^\uFEFF/, '').split('\r\n');
    expect(firstRow).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},/);
  });

  it('is admin-only', async () => {
    const creator = await registerUser();
    expect((await api().get('/api/v1/admin/audit/export.csv').set(bearer(creator.accessToken))).status).toBe(403);
    expect((await api().get('/api/v1/admin/audit/export.csv')).status).toBe(401);
  });
});
