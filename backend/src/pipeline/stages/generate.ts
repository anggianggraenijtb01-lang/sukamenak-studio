import sharp from 'sharp';
import { query } from '../../db/pool.js';
import { aspectSize } from '../../providers/aspect.js';
import { ProviderError } from '../../providers/errors.js';
import type { PipelineContext } from '../context.js';
import { callWithFallback } from '../modelCall.js';
import type { LoadedReference } from './analysis.js';

export interface GenerateOutcome {
  image: Buffer;
  costUsd: number;
  modelConfigId: string;
  referencesUsed: number;
}

/**
 * The poster's text is composited by us, on top of the generated image. Leaving it to the model produced
 * baked-in gibberish ("MENGAJJIAN", "Temp Tempen") that then sat under the real text. Measured on
 * Cloudflare flux-1-schnell: without this line the model paints its own lettering, with it the canvas
 * comes back as a clean background.
 */
export const NO_TEXT_DIRECTIVE =
  ' Gambar hanya latar dan objek: tanpa teks, tulisan, huruf, angka, atau watermark apa pun; biarkan area kosong polos untuk teks yang ditambahkan kemudian.';

/**
 * Design vocabulary ("poster", "undangan", "banner") makes the image model draw a finished layout, lettering
 * included — measured on Cloudflare flux-1-schnell, which returned "Temp Tempen" and "MENGAJJIAN" baked into
 * the canvas. The prompt sent to the image model therefore talks about a photo of a scene, not about a poster;
 * the words that ask for typography are dropped there and the real text is composited afterwards.
 */
const DESIGN_WORDS =
  /\b(poster|posters|spanduk|banner|banners|flyer|brosur|undangan|pamflet|tipografi|headline|tulisan|teks|text|lettering)\b/gi;

export function backgroundPrompt(prompt: string): string {
  const stripped = prompt
    .replace(DESIGN_WORDS, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return `${stripped}${NO_TEXT_DIRECTIVE}`;
}

/**
 * i2i sends ALL references to the image model as images; t2i sends none. The counters written to the
 * generation row come from what the adapter reports it actually sent, not from what was requested.
 */
export async function runGenerate(ctx: PipelineContext, prompt: string, references: LoadedReference[]): Promise<GenerateOutcome> {
  const mode = ctx.gen.mode;
  const { width, height } = aspectSize(ctx.template.aspect_ratio, 1024);
  // Only reserve a flat field for a zone the creator actually filled. Every zone used to be painted, so an
  // empty slot ("Ajakan bertindak" left blank) still left a dark empty box on the poster.
  const filled = new Set(
    Object.entries(ctx.gen.slot_values)
      .filter(([, value]) => typeof value === 'string' && value.trim() !== '')
      .map(([key]) => key),
  );
  const emptyZones = ctx.template.zones
    .filter((zone) => filled.has(zone.slot_key))
    .map((z) => ({ x: Number(z.x), y: Number(z.y), w: Number(z.w), h: Number(z.h) }));

  const { value, config } = await callWithFallback(mode, ctx.signal, async (adapter, cfg) => {
    const result = await (adapter.generateImage as NonNullable<typeof adapter.generateImage>)(
      cfg,
      {
        prompt: backgroundPrompt(prompt),
        mode,
        references: mode === 'i2i' ? references.map((r) => r.image) : [],
        aspectRatio: ctx.template.aspect_ratio,
        width,
        height,
        emptyZones,
      },
      { signal: ctx.signal },
    );
    // A model that returns something that is not a decodable image counts as a failure of that model.
    try {
      const meta = await sharp(result.image, { limitInputPixels: 100_000_000 }).metadata();
      if (!meta.width || !meta.height) throw new Error('empty');
    } catch {
      throw new ProviderError('PROVIDER_BAD_RESPONSE');
    }
    return result;
  });

  await query('UPDATE generations SET used_reference_image = $2, reference_count_used = $3, model_image_id = $4 WHERE id = $1', [
    ctx.gen.id,
    mode === 'i2i' && value.referencesUsed > 0,
    value.referencesUsed,
    config.id,
  ]);
  ctx.modelImageId = config.id;
  return { image: value.image, costUsd: value.costUsd, modelConfigId: config.id, referencesUsed: value.referencesUsed };
}
