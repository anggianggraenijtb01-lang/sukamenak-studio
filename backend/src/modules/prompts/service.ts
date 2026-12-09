import { query, queryOne } from '../../db/pool.js';
import { withTimeout } from '../../lib/async.js';
import { AppError, notFound } from '../../lib/errors.js';
import { analyzePrompt, heuristicImprove, type PromptAnalysis } from '../../engine/promptAnalysis.js';
import { buildScaffold, userPromptFor, SYSTEM_PROMPT, type PromptGeneratorInput, type PromptKind, type PromptScaffold } from '../../engine/promptKinds.js';
import { buildVideoPrompt, type VideoPrompt, type VideoPromptInput } from '../../engine/videoPrompt.js';
import { assertContentPolicy, findBlockedTerms } from '../../engine/policy.js';
import { MAX_REMARK_LENGTH } from '../../engine/promptComposer.js';
import { translateBriefToEnglish } from '../../engine/translateBrief.js';
import { processUploadedImage } from '../../storage/image.js';
import { sanitizeRemark } from '../../engine/sanitizeRemark.js';
export { researchSubject } from './knowledge.js';
import { getProvider, listActiveModels } from '../../providers/registry.js';
import { getActivePolicy } from '../shared/settings.js';

const MAX_SAVED_PROMPTS = 200;
/** Room for a reasoning model to think *and* answer; 600 (the improve default) left some kinds with an empty reply. */
const PROMPT_GENERATE_MAX_TOKENS = 2000;

export interface UserPromptRow {
  id: string;
  title: string;
  body: string;
  source: string;
  created_at: Date;
  updated_at: Date;
}

/** Explicit allowlist; the row's user_id is never returned. */
export const toUserPromptDTO = (r: UserPromptRow) => ({
  id: r.id,
  title: r.title,
  body: r.body,
  source: r.source,
  created_at: r.created_at,
  updated_at: r.updated_at,
});

const PROMPT_COLUMNS = 'id, title, body, source, created_at, updated_at';

export async function listUserPrompts(userId: string, page: number, limit: number, source?: 'manual' | 'imported' | 'generated') {
  const total = (await queryOne<{ n: number }>('SELECT count(*) AS n FROM user_prompts WHERE user_id = $1 AND ($2::text IS NULL OR source = $2)', [userId, source ?? null]))?.n ?? 0;
  const rows = await query<UserPromptRow>(
    `SELECT ${PROMPT_COLUMNS} FROM user_prompts WHERE user_id = $1 AND ($2::text IS NULL OR source = $2) ORDER BY updated_at DESC LIMIT $3 OFFSET $4`,
    [userId, source ?? null, limit, (page - 1) * limit],
  );
  return { items: rows.map(toUserPromptDTO), total };
}

export async function getUserPrompt(userId: string, id: string) {
  const row = await queryOne<UserPromptRow>(`SELECT ${PROMPT_COLUMNS} FROM user_prompts WHERE id = $1 AND user_id = $2`, [id, userId]);
  if (!row) throw notFound('Prompt');
  return toUserPromptDTO(row);
}

export async function createUserPrompt(userId: string, input: { title: string; body: string; source: string }) {
  const policy = await getActivePolicy();
  assertContentPolicy({ title: input.title, body: input.body }, policy.blocked_terms);

  const count = (await queryOne<{ n: number }>('SELECT count(*) AS n FROM user_prompts WHERE user_id = $1', [userId]))?.n ?? 0;
  if (count >= MAX_SAVED_PROMPTS) {
    throw new AppError('VALIDATION_ERROR', `Batas ${MAX_SAVED_PROMPTS} prompt tersimpan tercapai`);
  }
  const row = await queryOne<UserPromptRow>(
    `INSERT INTO user_prompts (user_id, title, body, source) VALUES ($1, $2, $3, $4) RETURNING ${PROMPT_COLUMNS}`,
    [userId, input.title, input.body, input.source],
  );
  return toUserPromptDTO(row as UserPromptRow);
}

export async function updateUserPrompt(userId: string, id: string, input: { title?: string; body?: string }) {
  const policy = await getActivePolicy();
  assertContentPolicy({ title: input.title, body: input.body }, policy.blocked_terms);
  const row = await queryOne<UserPromptRow>(
    `UPDATE user_prompts SET title = COALESCE($3, title), body = COALESCE($4, body)
      WHERE id = $1 AND user_id = $2 RETURNING ${PROMPT_COLUMNS}`,
    [id, userId, input.title ?? null, input.body ?? null],
  );
  if (!row) throw notFound('Prompt');
  return toUserPromptDTO(row);
}

export async function deleteUserPrompt(userId: string, id: string): Promise<void> {
  const rows = await query('DELETE FROM user_prompts WHERE id = $1 AND user_id = $2 RETURNING id', [id, userId]);
  if (rows.length === 0) throw notFound('Prompt');
}

export const analyze = (text: string): PromptAnalysis => analyzePrompt(text);

export interface ImproveResult {
  improved_text: string;
  score_before: number;
  score_after: number;
  source: 'model' | 'heuristic';
  suggestions: string[];
}

/**
 * `POST /prompts/translate`: the studio asks for the English version of a creator's brief before it spends a
 * generation, so the creator can read (and correct) what the image model will be told. Nothing is stored, and
 * `source: 'none'` means "keep your own words": no text model, or the brief is already English.
 */
export interface TranslateBriefResult {
  translated: string;
  source: 'model' | 'none';
  model_name: string | null;
}

export async function translateBrief(text: string): Promise<TranslateBriefResult> {
  const policy = await getActivePolicy();
  assertContentPolicy({ brief: text }, policy.blocked_terms);
  const out = await translateBriefToEnglish(text);
  // English runs longer than Indonesian (a 980-character brief came back over 1000), and the answer is sent
  // back as `remarks`, which the generation schema caps at 1000. Cut here so no caller has to remember.
  if (out) return { translated: out.text.slice(0, MAX_REMARK_LENGTH), source: 'model', model_name: out.model };
  return { translated: text, source: 'none', model_name: null };
}

/** Describe an uploaded image without saving it. The creator can edit the answer before using it. */
export async function promptFromImage(buffer: Buffer): Promise<{ prompt: string; source: 'vision' }> {
  const image = await processUploadedImage(buffer);
  const policy = await getActivePolicy();
  for (const model of await listActiveModels('vision')) {
    if (model.provider === 'mock') continue;
    const adapter = getProvider(model.provider);
    if (!adapter?.analyzeReference) continue;
    try {
      const result = await withTimeout(adapter.analyzeReference(model, {
        image: { data: image.buffer, mime: image.mime },
        role: 'prompt',
        instruction: 'Describe the visible subject, its distinctive shape and colours, setting, lighting, camera angle, and visual style as a useful image prompt in plain English. Identify uncertain objects cautiously. Do not invent brands, claims, or text.',
      }), model.timeout_ms);
      const prompt = sanitizeRemark(result.description, { blockedTerms: policy.blocked_terms, maxLength: MAX_REMARK_LENGTH });
      if (prompt) return { prompt, source: 'vision' };
    } catch {
      // Try the next active vision model.
    }
  }
  throw new AppError('NO_MODEL_AVAILABLE', 'Pemindaian gambar belum tersedia. Aktifkan model vision untuk menggunakan fitur ini.');
}

/**
 * Improves a user's own prompt. Uses the highest-priority active `text` model that has a registered
 * adapter; any failure, blocked output or empty output falls back to the deterministic heuristic.
 */
export async function improve(userId: string, text: string): Promise<ImproveResult> {
  const policy = await getActivePolicy();
  assertContentPolicy({ text }, policy.blocked_terms);

  const before = analyzePrompt(text);
  let improved: string | null = null;
  let source: 'model' | 'heuristic' = 'heuristic';
  let modelConfigId: string | null = null;

  for (const model of await listActiveModels('text')) {
    const adapter = getProvider(model.provider);
    if (!adapter?.improveText) continue;
    try {
      const result = await withTimeout(adapter.improveText(model, { text }), model.timeout_ms);
      const candidate = result.text.trim();
      if (candidate && findBlockedTerms([candidate], policy.blocked_terms).length === 0) {
        improved = candidate;
        source = result.source;
        modelConfigId = model.id;
        break;
      }
    } catch {
      // Try the next configured model, then the heuristic. The error is intentionally not surfaced.
    }
  }

  if (!improved) {
    improved = heuristicImprove(text).text || text.trim();
    source = 'heuristic';
    modelConfigId = null;
  }

  const after = analyzePrompt(improved);
  await query(
    `INSERT INTO prompt_improvements (user_id, input_text, output_text, score_before, score_after, model_config_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, text, improved, before.score, after.score, modelConfigId],
  );
  return {
    improved_text: improved,
    score_before: before.score,
    score_after: after.score,
    source,
    suggestions: after.suggestions,
  };
}

/**
 * Prompt generator. Uses the highest-priority active `text` model that implements `improveText` with the
 * kind's own instruction; any failure or empty answer falls back to the deterministic scaffold, so the page
 * keeps working with no provider key.
 */
export interface GeneratePromptResult {
  prompt: string;
  negative_prompt: string;
  tips: string[];
  shot_list: PromptScaffold['shot_list'];
  settings: PromptScaffold['settings'];
  kind: PromptKind;
  /** `model` when an LLM wrote it, `template` for the deterministic fallback. */
  source: 'model' | 'template';
  model_name: string | null;
}

export async function generatePrompt(input: PromptGeneratorInput): Promise<GeneratePromptResult> {
  const policy = await getActivePolicy();
  assertContentPolicy({ brief: input.brief }, policy.blocked_terms);

  const scaffold = buildScaffold(input);
  const request = { system: SYSTEM_PROMPT, text: userPromptFor(input), maxTokens: PROMPT_GENERATE_MAX_TOKENS };
  let prompt = scaffold.prompt;
  let source: 'model' | 'template' = 'template';
  let modelName: string | null = null;

  for (const model of await listActiveModels('text')) {
    // The mock provider answers the brief unchanged (its "improvement" is a stub), so the deterministic
    // scaffold below is a better answer than the mock. Skip it instead of letting it win the loop.
    if (model.provider === 'mock') continue;
    const adapter = getProvider(model.provider);
    if (!adapter?.improveText) continue;
    try {
      const result = await withTimeout(adapter.improveText(model, request), model.timeout_ms);
      const candidate = result.text.trim();
      if (candidate.length >= 20 && findBlockedTerms([candidate], policy.blocked_terms).length === 0) {
        prompt = candidate;
        source = 'model';
        modelName = model.name;
        break;
      }
    } catch {
      // Next configured model, then the scaffold. The provider error is deliberately not surfaced.
    }
  }

  return {
    prompt,
    negative_prompt: scaffold.negative_prompt,
    tips: scaffold.tips,
    shot_list: scaffold.shot_list,
    settings: scaffold.settings,
    kind: input.kind,
    source,
    model_name: modelName,
  };
}

/** A generated result belongs to the account immediately, even if the user leaves the page before the response arrives. */
export async function generateAndSavePrompt(userId: string, input: PromptGeneratorInput) {
  const count = (await queryOne<{ n: number }>('SELECT count(*) AS n FROM user_prompts WHERE user_id = $1', [userId]))?.n ?? 0;
  if (count >= MAX_SAVED_PROMPTS) throw new AppError('VALIDATION_ERROR', `Batas ${MAX_SAVED_PROMPTS} prompt tersimpan tercapai. Hapus beberapa prompt lama, lalu coba lagi.`);
  const result = await generatePrompt(input);
  const label = { video: 'Video', image: 'Gambar', social: 'Caption', copy: 'Teks iklan' }[input.kind];
  const title = `${label} · ${input.brief.trim().replace(/\s+/g, ' ')}`.slice(0, 120);
  const saved = await createUserPrompt(userId, { title, body: result.prompt, source: 'generated' });
  return { ...result, saved_prompt_id: saved.id };
}

/**
 * Video prompt for an external model. Stateless: nothing is rendered or stored, so it costs no quota —
 * only the content policy and the rate limiter apply.
 */
export async function videoPrompt(input: VideoPromptInput): Promise<VideoPrompt> {
  const policy = await getActivePolicy();
  assertContentPolicy({ brief: input.brief }, policy.blocked_terms);
  return buildVideoPrompt(input);
}
