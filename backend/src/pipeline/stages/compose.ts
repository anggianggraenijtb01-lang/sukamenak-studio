import { env } from '../../config/env.js';
import { query, queryOne } from '../../db/pool.js';
import { assertCoreBodyUsable } from '../../engine/placeholderCorePrompt.js';
import { composePromptDetailed } from '../../engine/promptComposer.js';
import { translateBriefToEnglish } from '../../engine/translateBrief.js';
import { corePromptAad, decryptWithCoreKey, encryptWithCoreKey, finalPromptAad } from '../../lib/coreCipher.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { DESIGN_REFERENCE_KEY } from './analysis.js';
import { sanitizeRemark } from '../../engine/sanitizeRemark.js';
import { stringValues, type PipelineContext } from '../context.js';

interface CorePromptRow {
  version: number;
  body_ciphertext: Buffer;
  body_iv: Buffer;
  body_auth_tag: Buffer;
}

/**
 * The creator's free description, rewritten in English when a text model is configured. The model
 * never sees the description verbatim otherwise (`FLUX.1 schnell` does not know `sate ayam`), and a
 * failed translation is not an error: the brief stays as written.
 */
async function englishBrief(ctx: PipelineContext): Promise<string | null> {
  const brief = ctx.gen.remarks?.trim();
  if (!brief) return null;
  const started = Date.now();
  const translated = await translateBriefToEnglish(brief, ctx.signal);
  if (!translated) return brief;
  logger.debug(
    { generation_id: ctx.gen.id, model_name: translated.model, duration_ms: Date.now() - started },
    'brief rewritten in English',
  );
  return translated.text;
}

/**
 * Deterministic composition (no model). Decrypts the active core prompt, fills it from the slot values,
 * remarks and reference analysis, and stores the result ONLY as ciphertext. The returned plaintext lives
 * in memory for the generate stage and is never logged.
 */
export async function runCompose(ctx: PipelineContext, analysis: Record<string, string>): Promise<{ prompt: string }> {
  const row = await queryOne<CorePromptRow>(
    'SELECT version, body_ciphertext, body_iv, body_auth_tag FROM core_prompts WHERE key = $1 AND is_active',
    [ctx.template.core_prompt_key],
  );
  if (!row) throw new AppError('CORE_PROMPT_REQUIRED', 'Template belum memiliki core prompt aktif');

  const coreBody = decryptWithCoreKey(
    { ciphertext: row.body_ciphertext, iv: row.body_iv, authTag: row.body_auth_tag },
    corePromptAad(ctx.template.core_prompt_key, row.version),
  );

  // The active core prompt can still be the committed stand-in; production refuses to generate from it.
  assertCoreBodyUsable(coreBody, env.NODE_ENV);

  // The image models do not read Indonesian; the text model rewrites the brief in English first and
  // any failure keeps the creator's own words (the composer handles both).
  const remarks = await englishBrief(ctx);

  const { prompt: composed } = composePromptDetailed({
    coreBody,
    slots: ctx.template.slots.map((s) => ({
      key: s.key,
      label: s.label,
      blank_index: s.blank_index,
      required: s.required,
      default_value: s.default_value,
      max_length: s.max_length,
      source_hint: s.source_hint,
    })),
    slotValues: stringValues(ctx.gen.slot_values),
    remarks,
    subject: ctx.gen.subject,
    aspectRatio: ctx.template.aspect_ratio,
    analysis,
    brand: { palette: ctx.palette },
    textZones: ctx.template.zones.map((z) => ({ slot_key: z.slot_key, x: Number(z.x), y: Number(z.y), w: Number(z.w), h: Number(z.h) })),
    blockedTerms: ctx.blockedTerms,
  });
  const designNote = analysis[DESIGN_REFERENCE_KEY]
    ? sanitizeRemark(analysis[DESIGN_REFERENCE_KEY], { blockedTerms: ctx.blockedTerms, maxLength: 320 })
    : '';
  // Put this near the start: providers with short prompt limits trim the tail.
  const prompt = designNote ? `Visual direction from uploaded reference: ${designNote}.\n${composed}` : composed;

  // Length only: the prompt itself stays in memory. Workers AI rejects more than 2048 characters, so this line
  // is what tells a "the model refused" report apart from a provider outage.
  logger.debug({ generation_id: ctx.gen.id, chars: prompt.length }, 'prompt composed');

  const enc = encryptWithCoreKey(prompt, finalPromptAad(ctx.gen.id));
  await query(
    'UPDATE generations SET final_prompt_ciphertext = $2, final_prompt_iv = $3, final_prompt_auth_tag = $4 WHERE id = $1',
    [ctx.gen.id, enc.ciphertext, enc.iv, enc.authTag],
  );
  return { prompt };
}
