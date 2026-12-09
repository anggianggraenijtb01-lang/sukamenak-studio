import { afterEach, describe, expect, it } from 'vitest';
import { registerProvider } from '../../src/providers/registry.js';
import { mockProvider } from '../../src/providers/mock.js';
import { pool, api, bearer, registerUser, useDatabase } from '../helpers/api.js';

useDatabase();

const BRIEF = 'keripik tempe renyah kemasan 250 gram, dijual warung desa';

const post = (token: string, body: Record<string, unknown>) => api().post('/api/v1/prompts/generate').set(bearer(token)).send(body);

/** Activates one seeded openai_compat text candidate so a real adapter name can be exercised. */
async function activateCompatTextModel(): Promise<{ id: string; name: string }> {
  const { rows: candidates } = await pool.query<{ id: string; name: string }>(
    "SELECT id, name FROM model_configs WHERE capability = 'text' AND provider = 'openai_compat' ORDER BY priority LIMIT 1",
  );
  expect(candidates.length).toBe(1);
  const target = candidates[0]!;
  // One default per capability: the mock row holds it until this test takes it over. The key variable is
  // cleared because the registry drops a model whose api_key_env is unset, and this fake adapter needs no key.
  await pool.query("UPDATE model_configs SET is_default = false WHERE capability = 'text' AND is_default = true");
  await pool.query('UPDATE model_configs SET is_active = true, is_default = true, api_key_env = NULL WHERE id = $1', [target.id]);
  return target;
}

async function deactivateCompatTextModels(): Promise<void> {
  await pool.query("UPDATE model_configs SET is_active = false, is_default = false WHERE capability = 'text' AND provider = 'openai_compat'");
  await pool.query("UPDATE model_configs SET is_active = true, is_default = true WHERE capability = 'text' AND provider = 'mock'");
}

describe('POST /prompts/generate', () => {
  afterEach(async () => {
    registerProvider(mockProvider);
    await deactivateCompatTextModels();
  });

  it('requires authentication and rejects a body the schema cannot accept', async () => {
    expect((await api().post('/api/v1/prompts/generate').send({ brief: BRIEF })).status).toBe(401);

    const user = await registerUser();
    const token = user.accessToken;
    expect((await post(token, {})).status).toBe(400);
    expect((await post(token, { brief: 'abc' })).status).toBe(400);
    expect((await post(token, { brief: 'x'.repeat(601) })).status).toBe(400);
    expect((await post(token, { brief: BRIEF, kind: 'podcast' })).status).toBe(400);
    // Strict schema: an unknown field is a client error, not something silently dropped.
    expect((await post(token, { brief: BRIEF, kind: 'image', colour: 'biru' })).status).toBe(400);
  });

  it('answers every kind from the deterministic scaffold when only the mock text model is active', async () => {
    const user = await registerUser();
    for (const kind of ['video', 'image', 'social', 'copy'] as const) {
      const res = await post(user.accessToken, { brief: BRIEF, kind, language: 'id' });
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ kind, source: 'template', model_name: null });
      expect(res.body.data.prompt.length).toBeGreaterThan(20);
      // The mock provider echoes the brief; the scaffold must never be that echo.
      expect(res.body.data.prompt).not.toBe(BRIEF);
      expect(res.body.data.prompt.toLowerCase()).not.toBe(BRIEF.toUpperCase().toLowerCase());
    }
  });

  it('saves generated results to the owner and lists them separately from manual prompts', async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const generated = await post(owner.accessToken, { brief: BRIEF, kind: 'image' });
    expect(generated.status).toBe(200);
    expect(generated.body.data.saved_prompt_id).toEqual(expect.any(String));
    const history = await api().get('/api/v1/prompts?source=generated').set(bearer(owner.accessToken));
    expect(history.status).toBe(200);
    expect(history.body.data).toHaveLength(1);
    expect(history.body.data[0]).toMatchObject({ id: generated.body.data.saved_prompt_id, body: generated.body.data.prompt, source: 'generated' });
    expect((await api().get('/api/v1/prompts?source=generated').set(bearer(other.accessToken))).body.data).toEqual([]);
    expect((await api().get('/api/v1/prompts?source=manual').set(bearer(owner.accessToken))).body.data).toEqual([]);
    expect((await api().post('/api/v1/prompts').set(bearer(owner.accessToken)).send({ title: 'Spoof', body: 'x', source: 'generated' })).status).toBe(400);
  });

  it('returns the shot plan for a video prompt and nothing extra for the other kinds', async () => {
    const user = await registerUser();
    const video = await post(user.accessToken, { brief: BRIEF, kind: 'video', duration_seconds: 10, model: 'sora2' });
    expect(video.body.data.settings).toMatchObject({ model: 'sora2', duration_seconds: 10 });
    expect(video.body.data.shot_list.length).toBeGreaterThan(0);
    expect(video.body.data.negative_prompt.length).toBeGreaterThan(0);
    expect(video.body.data.shot_list.reduce((sum: number, s: { seconds: number }) => sum + s.seconds, 0)).toBe(10);

    for (const kind of ['image', 'social', 'copy'] as const) {
      const res = await post(user.accessToken, { brief: BRIEF, kind });
      expect(res.body.data.settings).toBeNull();
      expect(res.body.data.shot_list).toEqual([]);
      expect(res.body.data.negative_prompt).toBe('');
    }
  });

  it('uses the configured text model and reports which one answered', async () => {
    const model = await activateCompatTextModel();
    // The adapter name comes from the model row: this fake stands in for the gateway call.
    registerProvider({
      name: 'openai_compat',
      async improveText(_config, { text, system }) {
        expect(system).toContain('HANYA prompt siap tempel');
        expect(text).toContain('Brief dari pengguna:');
        return { text: 'Prompt dari model: sate ayam madura di meja kayu, cahaya sore, close-up.', source: 'model', costUsd: 0 };
      },
    });

    const user = await registerUser();
    const res = await post(user.accessToken, { brief: BRIEF, kind: 'image' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ source: 'model', model_name: model.name });
    expect(res.body.data.prompt).toBe('Prompt dari model: sate ayam madura di meja kayu, cahaya sore, close-up.');
  });

  it('falls back to the scaffold when the model answers too little or gets blocked', async () => {
    await activateCompatTextModel();
    const user = await registerUser();

    registerProvider({ name: 'openai_compat', async improveText() { return { text: 'ok', source: 'model', costUsd: 0 }; } });
    const short = await post(user.accessToken, { brief: BRIEF, kind: 'image' });
    expect(short.body.data).toMatchObject({ source: 'template', model_name: null });

    registerProvider({
      name: 'openai_compat',
      async improveText() {
        return { text: 'Poster promosi judi online dengan jackpot besar', source: 'model', costUsd: 0 };
      },
    });
    const blocked = await post(user.accessToken, { brief: BRIEF, kind: 'image' });
    expect(blocked.body.data).toMatchObject({ source: 'template', model_name: null });

    registerProvider({
      name: 'openai_compat',
      async improveText() {
        throw new Error('gateway down');
      },
    });
    const failed = await post(user.accessToken, { brief: BRIEF, kind: 'video' });
    expect(failed.status).toBe(200);
    expect(failed.body.data).toMatchObject({ source: 'template', kind: 'video' });
  });

  it('rejects a brief that violates the content policy without echoing the term', async () => {
    const user = await registerUser();
    const res = await post(user.accessToken, { brief: 'promosi judi online besar-besaran untuk warung', kind: 'image' });
    expect(res.status).toBe(422);
    expect(res.body.error_code).toBe('CONTENT_POLICY_VIOLATION');
    expect(JSON.stringify(res.body)).not.toMatch(/judi/i);
  });

  it('keeps the old /prompts/video endpoint working exactly as before', async () => {
    const user = await registerUser();
    const res = await api().post('/api/v1/prompts/video').set(bearer(user.accessToken)).send({ brief: BRIEF, model: 'veo3', language: 'id' });
    expect(res.status).toBe(200);
    expect(res.body.data.prompt).toMatch(/^Sebuah video 9:16 berdurasi 8 detik/);
    expect(res.body.data).not.toHaveProperty('source');
  });
});
