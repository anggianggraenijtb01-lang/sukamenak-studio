import { createHash } from 'node:crypto';
import { logger } from '../lib/logger.js';
import { getProvider, resolveModels } from '../providers/registry.js';

/**
 * The image models this project can afford (Cloudflare FLUX.1 schnell, mock) do not know Indonesian,
 * so "sate ayam" renders as a generic roast chicken. The active `text` model already speaks both
 * languages, so it rewrites the creator's brief in English before the deterministic composer fills
 * the core prompt. Nothing else changes: the composer still sanitises, routes and caps the result.
 *
 * Any failure (no text model, no key, timeout, empty answer) returns null and the caller keeps the
 * creator's own words, which is the behaviour before this step existed.
 */

const SYSTEM = `You prepare a brief for an image model. The creator writes in Indonesian.
Rewrite the brief in English and keep every concrete detail: the object and its visible form, portion or size,
material, colour, lighting, camera angle, background, styling and mood. Drop nothing, invent nothing, add no
prices, brands or claims.
Reply with one paragraph of plain English only - no preamble, no list, no quotation marks.
Never write words that belong on the image itself (text, lettering, headline, caption, logo): the application
draws the words itself.`;

/**
 * A brief is at most `MAX_REMARK_LENGTH` (1000) characters, so the answer itself needs a few hundred tokens -
 * but a reasoning model spends most of the budget thinking first. Measured on 9Router DeepSeek V4.1 Flash with
 * a 978-character brief: 1384 reasoning tokens for a 483-character answer, so 2000 left nothing for the answer
 * and the call came back with empty content (`PROVIDER_BAD_RESPONSE`), which silently sent Indonesian to the
 * image model. 4000 leaves room for both.
 */
const MAX_TOKENS = 4000;
const CACHE_LIMIT = 200;
/**
 * The step is optional, so it may not eat a job that has `JOB_TIMEOUT_MS` (120 s) for everything. 20 s was too
 * tight: a 978-character brief on 9Router DeepSeek V4.1 Flash timed out twice in a row (20 s each, both models
 * skipped), and the creator's Indonesian text went to the image model untranslated.
 */
const TRANSLATE_TIMEOUT_MS = 45_000;
const cache = new Map<string, string>();

/** Small, explicit disambiguations for names whose literal translation changes the pictured species. */
export function groundKnownSubjects(text: string): string {
  return text.replace(/\bkangkung\b/gi, 'water spinach (Ipomoea aquatica, long narrow leaves and hollow stems)');
}

export interface TranslatedBrief {
  text: string;
  /** Model that answered, or `cache`. For logs only. */
  model: string;
}

/**
 * Words that mark an English brief. Only used to skip the call: translating English to English costs 20 s
 * and buys nothing, and the studio already sends the rewritten text after the user confirms it.
 */
const ENGLISH_MARKERS = new Set([
  'the', 'a', 'an', 'of', 'with', 'and', 'or', 'on', 'in', 'at', 'from', 'for', 'to', 'by',
  'background', 'lighting', 'light', 'view', 'angle', 'shot', 'style', 'colour', 'color', 'warm', 'cool',
  'table', 'wooden', 'space', 'left', 'right', 'top', 'bottom', 'soft', 'bright', 'empty', 'frame',
]);

/** True when the brief already reads as English, so the model has nothing to translate. */
export function looksEnglish(text: string): boolean {
  const words = text.toLowerCase().match(/[a-z]{2,}/g) ?? [];
  if (words.length === 0) return false;
  const hits = words.filter((w) => ENGLISH_MARKERS.has(w)).length;
  return hits >= 2 && hits / words.length >= 0.1;
}

/** Rewrites an Indonesian brief in English, or null when no text model answers. Cached per exact text. */
export async function translateBriefToEnglish(text: string, signal?: AbortSignal): Promise<TranslatedBrief | null> {
  const grounded = groundKnownSubjects(text);
  if (looksEnglish(text)) return grounded !== text ? { text: grounded, model: 'subject-dictionary' } : null;
  const key = createHash('sha256').update(text).digest('hex');
  const cached = cache.get(key);
  if (cached) return { text: cached, model: 'cache' };

  let models: Awaited<ReturnType<typeof resolveModels>>;
  try {
    models = await resolveModels('text');
  } catch {
    // NO_MODEL_AVAILABLE: the installation runs without a text model, which is a supported state.
    return grounded !== text ? { text: grounded, model: 'subject-dictionary' } : null;
  }

  for (const model of models) {
    // The mock provider echoes its input, so it would "translate" nothing and win the loop.
    if (model.provider === 'mock') continue;
    const adapter = getProvider(model.provider);
    if (!adapter?.improveText) continue;
    if (signal?.aborted) return null;
    try {
      const deadline = AbortSignal.timeout(TRANSLATE_TIMEOUT_MS);
      const result = await adapter.improveText(
        model,
        { text: grounded, system: SYSTEM, maxTokens: MAX_TOKENS },
        { signal: signal ? AbortSignal.any([signal, deadline]) : deadline },
      );
      const translated = result.text.trim();
      if (!translated) continue;
      // A wrong vegetable is worse than leaving the creator's word untranslated.
      if (grounded !== text && (!/water spinach/i.test(translated) || /\b(bok choy|pak ?choy|pakcoy)\b/i.test(translated))) continue;
      if (cache.size >= CACHE_LIMIT) {
        const oldest = cache.keys().next().value;
        if (oldest !== undefined) cache.delete(oldest);
      }
      cache.set(key, translated);
      return { text: translated, model: model.name };
    } catch (err) {
      logger.debug(
        { provider: model.provider, model_name: model.name, code: (err as { code?: string }).code ?? null },
        'brief translation failed, trying the next text model',
      );
    }
  }
  return grounded !== text ? { text: grounded, model: 'subject-dictionary' } : null;
}
